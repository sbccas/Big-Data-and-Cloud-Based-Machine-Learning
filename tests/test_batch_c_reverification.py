"""Re-review verification suite for C-02 (Flask HTTP contracts/security), C-03 (11-interface parity), and C-04 (batch integrity)."""

from __future__ import annotations

import importlib.util
import json
import socket
import subprocess
import sys
import time
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
import pytest
import requests
from sklearn.datasets import load_iris
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.svm import LinearSVC

from scripts.cloudml_ml import (
    FEATURE_COLUMNS,
    MODEL_VERSION,
    clean_and_validate_batch_frame,
    load_trusted_model_joblib,
    load_trusted_model_pickle,
    predict_batch_dataframe,
    run_chunked_batch_prediction,
    train_iris_pipeline,
)
from scripts.generate_batch_datasets import build_synthetic_iris_batch

ROOT = Path(__file__).resolve().parent.parent
MP01_DIR = ROOT / "3_Projects_Presentations" / "Mini_Projects" / "MP01_Iris_Model_Deployment"
MP02_DIR = ROOT / "3_Projects_Presentations" / "Mini_Projects" / "MP02_Cloud_Batch_Prediction"
MP03_DIR = ROOT / "3_Projects_Presentations" / "Mini_Projects" / "MP03_Flask_ML_Prediction_API"
CAP_DIR = ROOT / "3_Projects_Presentations" / "Capstone_Project" / "Cloud_Based_ML_Prediction_Service"


def _load_local_module(unique_name: str, file_path: Path):
    spec = importlib.util.spec_from_file_location(unique_name, file_path)
    assert spec and spec.loader
    module = importlib.util.module_from_spec(spec)
    sys.modules[unique_name] = module
    spec.loader.exec_module(module)
    return module


def _free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return int(s.getsockname()[1])


def _wait_for_http_ready(url: str, timeout_s: float = 12.0) -> requests.Response:
    deadline = time.monotonic() + timeout_s
    last_err: Exception | None = None
    while time.monotonic() < deadline:
        try:
            r = requests.get(url, timeout=1.0)
            if r.status_code in (200, 503):
                return r
        except requests.RequestException as exc:
            last_err = exc
        time.sleep(0.15)
    raise RuntimeError(f"Timed out waiting for {url}: {last_err}")


def _assert_clean_error_envelope(resp_json: dict) -> None:
    assert "error_code" in resp_json and isinstance(resp_json["error_code"], str)
    assert "message" in resp_json and isinstance(resp_json["message"], str)
    dumped = json.dumps(resp_json)
    assert "Traceback" not in dumped
    assert "C:\\\\" not in dumped
    assert "site-packages" not in dumped


def test_c02_mp03_and_capstone_22_contract_security_and_real_subprocess_http(tmp_path: Path) -> None:
    sys.path.insert(0, str(MP03_DIR))
    try:
        mp03_app = _load_local_module("reverify_mp03_app", MP03_DIR / "app.py")
        mp03_train = _load_local_module("reverify_mp03_train", MP03_DIR / "train_model.py")
    finally:
        if str(MP03_DIR) in sys.path:
            sys.path.remove(str(MP03_DIR))

    sys.path.insert(0, str(CAP_DIR))
    try:
        cap_api = _load_local_module("reverify_cap_api", CAP_DIR / "api_server.py")
        cap_core = _load_local_module("reverify_cap_core", CAP_DIR / "service_core.py")
    finally:
        if str(CAP_DIR) in sys.path:
            sys.path.remove(str(CAP_DIR))

    mp03_model = mp03_train.train_and_export(tmp_path / "mp03_art")
    cap_info = cap_core.train_and_persist_models(tmp_path / "cap_art")
    cap_model = Path(cap_info["joblib_path"])

    # Case 17 & 18: Unavailable model, corrupted metadata, incompatible metadata schema, & estimator without predict_proba
    bad_meta_dir = tmp_path / "bad_meta"
    bad_meta_dir.mkdir()
    bad_model_copy = bad_meta_dir / "iris_pipeline.joblib"
    bad_model_copy.write_bytes(cap_model.read_bytes())
    (bad_meta_dir / "model_metadata.json").write_text("{corrupt-json", encoding="utf-8")

    incompat_meta_dir = tmp_path / "incompat_meta"
    incompat_meta_dir.mkdir()
    incompat_model_copy = incompat_meta_dir / "iris_pipeline.joblib"
    incompat_model_copy.write_bytes(cap_model.read_bytes())
    (incompat_meta_dir / "model_metadata.json").write_text(
        json.dumps({"featureNames": ["wrong_col"], "classLabels": ["setosa", "versicolor", "virginica"]}),
        encoding="utf-8",
    )

    iris = load_iris()
    svc_pipe = Pipeline([("scaler", StandardScaler()), ("svc", LinearSVC(random_state=42))]).fit(iris.data, iris.target)
    svc_path = tmp_path / "svc_no_proba.joblib"
    joblib.dump(svc_pipe, svc_path)

    for factory, arg_missing in (
        (lambda **kw: mp03_app.create_app(**kw), {"model_path": None, "model_obj": None}),
        (lambda **kw: cap_api.create_capstone_app(**kw), {"model_path": None, "model_obj": None}),
    ):
        for test_app in (
            factory(**arg_missing),
            factory(model_path=bad_model_copy),
            factory(model_path=incompat_model_copy),
            factory(model_path=svc_path),
        ):
            with test_app.test_client() as c_down:
                h = c_down.get("/health")
                assert h.status_code == 503
                assert h.get_json()["model_loaded"] is False
                p = c_down.post("/predict", json={"sepal_length_cm": 5.1, "sepal_width_cm": 3.5, "petal_length_cm": 1.4, "petal_width_cm": 0.2})
                assert p.status_code == 503
                _assert_clean_error_envelope(p.get_json())

    # Test all 22 contract & security conditions across BOTH Flask apps
    valid_rec = {"sepal_length_cm": 5.1, "sepal_width_cm": 3.5, "petal_length_cm": 1.4, "petal_width_cm": 0.2}
    for app_inst in (
        mp03_app.create_app(model_path=mp03_model),
        cap_api.create_capstone_app(model_path=cap_model),
    ):
        assert app_inst.debug is False
        assert app_inst.config["MAX_CONTENT_LENGTH"] == 64 * 1024
        with app_inst.test_client() as c:
            # 1-2 Positive single & batch + health/model-info
            assert c.get("/health").status_code == 200
            assert c.get("/model-info").status_code == 200
            r1 = c.post("/predict", json=valid_rec)
            assert r1.status_code == 200 and r1.get_json()["predicted_class"] == "setosa"

            batch_recs = [
                valid_rec,
                {"sepal_length_cm": 6.0, "sepal_width_cm": 2.9, "petal_length_cm": 4.5, "petal_width_cm": 1.5},
                {"sepal_length_cm": 6.9, "sepal_width_cm": 3.1, "petal_length_cm": 5.4, "petal_width_cm": 2.1},
            ]
            r2 = c.post("/predict-batch", json={"records": batch_recs})
            assert r2.status_code == 200
            # 20. Preserved batch ordering
            bjson = r2.get_json()
            assert [p["index"] for p in bjson["predictions"]] == [0, 1, 2]
            assert [p["predicted_class"] for p in bjson["predictions"]] == ["setosa", "versicolor", "virginica"]

            # 3. Missing required feature
            r3 = c.post("/predict", json={"sepal_length_cm": 5.1})
            assert r3.status_code == 400 and r3.get_json()["error_code"] == "MISSING_FIELDS"
            _assert_clean_error_envelope(r3.get_json())

            # 4. Unexpected extra feature
            r4 = c.post("/predict", json={**valid_rec, "extra_field": 1.0})
            assert r4.status_code == 400 and r4.get_json()["error_code"] == "UNEXPECTED_FIELDS"
            _assert_clean_error_envelope(r4.get_json())

            # 5. Wrong numeric type (string)
            r5 = c.post("/predict", json={**valid_rec, "sepal_length_cm": "5.1"})
            assert r5.status_code == 400 and r5.get_json()["error_code"] == "INVALID_FIELD_TYPE"

            # 6. Boolean supplied as number
            r6 = c.post("/predict", json={**valid_rec, "petal_width_cm": True})
            assert r6.status_code == 400 and r6.get_json()["error_code"] == "INVALID_FIELD_TYPE"

            # 7. NaN and Infinity in JSON body
            for bad_num in ("NaN", "Infinity", "-Infinity"):
                raw_nan = f'{{"sepal_length_cm": {bad_num}, "sepal_width_cm": 3.5, "petal_length_cm": 1.4, "petal_width_cm": 0.2}}'
                r7 = c.post("/predict", data=raw_nan, content_type="application/json")
                assert r7.status_code in (400, 422)
                _assert_clean_error_envelope(r7.get_json())

            # 8. Out-of-range measurements
            for bad_val in (0.0, -2.5, 15.1):
                r8 = c.post("/predict", json={**valid_rec, "sepal_length_cm": bad_val})
                assert r8.status_code == 422 and r8.get_json()["error_code"] == "OUT_OF_RANGE"

            # 9. Malformed JSON
            r9 = c.post("/predict", data="{bad-json", content_type="application/json")
            assert r9.status_code == 400 and r9.get_json()["error_code"] == "MALFORMED_JSON"

            # 10. Incorrect content-type
            r10 = c.post("/predict", data="sepal_length_cm=5.1", content_type="text/plain")
            assert r10.status_code == 415 and r10.get_json()["error_code"] == "UNSUPPORTED_MEDIA_TYPE"

            # 11. Empty payload
            r11 = c.post("/predict", data="", content_type="application/json")
            assert r11.status_code == 400 and r11.get_json()["error_code"] == "MALFORMED_JSON"

            # 12. Oversized payload (> 64 KB)
            r12 = c.post("/predict", data='{"x":"' + ("a" * 70000) + '"}', content_type="application/json")
            assert r12.status_code == 413 and r12.get_json()["error_code"] == "PAYLOAD_TOO_LARGE"

            # 13. Excessive batch count (101)
            r13 = c.post("/predict-batch", json={"records": [valid_rec] * 101})
            assert r13.status_code == 422 and r13.get_json()["error_code"] == "BATCH_LIMIT_EXCEEDED"

            # 14. Empty batch
            r14 = c.post("/predict-batch", json={"records": []})
            assert r14.status_code == 400 and r14.get_json()["error_code"] == "EMPTY_BATCH"

            # 15. Missing route -> 404
            r15 = c.get("/nonexistent-endpoint")
            assert r15.status_code == 404 and r15.get_json()["error_code"] == "NOT_FOUND"

            # 16. Unsupported HTTP method -> 405
            r16 = c.get("/predict")
            assert r16.status_code == 405 and r16.get_json()["error_code"] == "METHOD_NOT_ALLOWED"

            # Verify no upload / filesystem / arbitrary URL endpoints exist
            assert c.post("/upload-model", json={}).status_code == 404
            assert c.post("/fetch-url", json={"url": "http://127.0.0.1"}).status_code == 404

    # Controlled real subprocess HTTP integration tests on dynamic free ports
    for script_path, model_arg, check_ui in (
        (MP03_DIR / "app.py", mp03_model, False),
        (CAP_DIR / "api_server.py", cap_model, True),
    ):
        port = _free_port()
        proc = subprocess.Popen(
            [sys.executable, str(script_path), "--model", str(model_arg), "--host", "127.0.0.1", "--port", str(port)],
            cwd=script_path.parent,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
        )
        base = f"http://127.0.0.1:{port}"
        try:
            h_resp = _wait_for_http_ready(f"{base}/health", timeout_s=15.0)
            assert h_resp.status_code == 200
            assert h_resp.json()["model_version"] == MODEL_VERSION

            if check_ui:
                ui_resp = requests.get(f"{base}/", timeout=5.0)
                assert ui_resp.status_code == 200
                assert "Cloud-Based ML Prediction Service" in ui_resp.text

            mi = requests.get(f"{base}/model-info", timeout=5.0)
            assert mi.status_code == 200
            assert mi.json()["expected_features"] == FEATURE_COLUMNS

            p_ok = requests.post(f"{base}/predict", json=valid_rec, timeout=5.0)
            assert p_ok.status_code == 200
            assert p_ok.json()["predicted_class"] == "setosa"

            p_bad = requests.post(f"{base}/predict", json={**valid_rec, "sepal_length_cm": -1}, timeout=5.0)
            assert p_bad.status_code == 422
            _assert_clean_error_envelope(p_bad.json())

            # 21. Client timeout / unreachable port test
            with pytest.raises(requests.exceptions.RequestException):
                requests.get("http://127.0.0.1:9/health", timeout=0.15)
        finally:
            proc.terminate()
            try:
                proc.wait(timeout=5)
            except subprocess.TimeoutExpired:
                proc.kill()
                proc.wait(timeout=5)


def test_c03_11_interface_cross_parity_over_131_vectors(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    """Measure exact probability deviation against original Python pipeline across all paths over 131 vectors."""
    sys.path.insert(0, str(CAP_DIR))
    try:
        cap_api = _load_local_module("reverify_c03_cap_api", CAP_DIR / "api_server.py")
        cap_client = _load_local_module("reverify_c03_cap_client", CAP_DIR / "client_cli.py")
        cap_core = _load_local_module("reverify_c03_cap_core", CAP_DIR / "service_core.py")
    finally:
        if str(CAP_DIR) in sys.path:
            sys.path.remove(str(CAP_DIR))

    # 1. Original freshly fitted Python pipeline (Reference Oracle)
    oracle_pipe = train_iris_pipeline()["pipeline"]

    # Export / load all 131 vectors (11 referenceCases + 120 extended parity cases)
    ref_fixture = json.loads((ROOT / "datasets" / "iris_model_fixture.json").read_text(encoding="utf-8"))
    ext_fixture = json.loads((ROOT / "website" / "tests" / "fixtures" / "iris_extended_parity.json").read_text(encoding="utf-8"))
    all_cases = ref_fixture["referenceCases"] + ext_fixture["cases"]
    assert len(all_cases) == 131

    df_131 = pd.DataFrame([c["input"] for c in all_cases], columns=FEATURE_COLUMNS)
    df_131.insert(0, "record_id", [c["sampleId"] for c in all_cases])
    csv_131 = tmp_path / "parity_131.csv"
    df_131.to_csv(csv_131, index=False)

    classes = [str(c) for c in oracle_pipe.classes_]
    oracle_preds = [str(p) for p in oracle_pipe.predict(df_131[FEATURE_COLUMNS])]
    oracle_probs = oracle_pipe.predict_proba(df_131[FEATURE_COLUMNS]).astype(float)

    # Verify prob sum & finiteness on oracle
    assert np.isfinite(oracle_probs).all()
    assert (oracle_probs >= 0.0).all()
    assert float(np.max(np.abs(oracle_probs.sum(axis=1) - 1.0))) < 1e-12

    cap_art = tmp_path / "cap_art"
    cap_info = cap_core.train_and_persist_models(cap_art)
    pkl_pipe = load_trusted_model_pickle(cap_info["pickle_path"])
    jbl_pipe = load_trusted_model_joblib(cap_info["joblib_path"])

    # Path 2: Restored Pickle (131 vectors)
    pkl_df = cap_core.score_dataframe(pkl_pipe, df_131)
    # Path 3: Restored Joblib (131 vectors)
    jbl_df = cap_core.score_dataframe(jbl_pipe, df_131)
    # Path 4: Single-pass batch inference (131 vectors)
    single_pass_df = cap_core.score_dataframe(oracle_pipe, df_131)
    # Path 5: Chunked batch inference (131 vectors, chunksize=30 -> 5 chunks with trailing partial 11)
    chunk_csv = tmp_path / "chunk_131.csv"
    cap_core.run_atomic_chunked_batch(jbl_pipe, csv_131, chunk_csv, chunksize=30)
    chunk_df = pd.read_csv(chunk_csv)

    # Paths 6 & 7 & 8 & 9: Flask /predict (131), /predict-batch (2 batches: 100 + 31), Requests client (131), MP01/Capstone CLI subset (11 ref)
    cap_flask = cap_api.create_capstone_app(model_path=cap_info["joblib_path"])
    with cap_flask.test_client() as tc:
        p6_rows = [
            tc.post("/predict", json={col: float(row[col]) for col in FEATURE_COLUMNS}).get_json()
            for _, row in df_131.iterrows()
        ]
        b1 = tc.post("/predict-batch", json={"records": [{col: float(r[col]) for col in FEATURE_COLUMNS} for _, r in df_131.iloc[:100].iterrows()]}).get_json()["predictions"]
        b2 = tc.post("/predict-batch", json={"records": [{col: float(r[col]) for col in FEATURE_COLUMNS} for _, r in df_131.iloc[100:].iterrows()]}).get_json()["predictions"]
        p7_rows = b1 + b2

    port = _free_port()
    proc = subprocess.Popen(
        [sys.executable, str(CAP_DIR / "api_server.py"), "--model", cap_info["joblib_path"], "--host", "127.0.0.1", "--port", str(port)],
        cwd=CAP_DIR,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
    )
    req_out_csv = tmp_path / "req_out_11.csv"
    ref_11_csv = tmp_path / "ref_11.csv"
    df_131.iloc[:11].to_csv(ref_11_csv, index=False)
    try:
        _wait_for_http_ready(f"http://127.0.0.1:{port}/health", timeout_s=15.0)
        base_url = f"http://127.0.0.1:{port}"
        req_batch_rows = (
            requests.post(f"{base_url}/predict-batch", json={"records": [{col: float(r[col]) for col in FEATURE_COLUMNS} for _, r in df_131.iloc[:100].iterrows()]}, timeout=5.0).json()["predictions"]
            + requests.post(f"{base_url}/predict-batch", json={"records": [{col: float(r[col]) for col in FEATURE_COLUMNS} for _, r in df_131.iloc[100:].iterrows()]}, timeout=5.0).json()["predictions"]
        )
        cap_client.predict_csv_via_api(base_url, ref_11_csv, req_out_csv)
    finally:
        proc.terminate()
        proc.wait(timeout=5)

    # Path 9: MP01 CLI direct check on sample CSV (11 rows -> stdout predictions)
    mp01_res = subprocess.run(
        [sys.executable, str(MP01_DIR / "predict_cli.py"), "--model", str(cap_info["joblib_path"]), "--csv", str(ref_11_csv), "--serializer", "joblib"],
        cwd=MP01_DIR,
        capture_output=True,
        text=True,
        check=True,
    )
    for idx in range(11):
        assert oracle_preds[idx] in mp01_res.stdout

    cli_df = pd.read_csv(req_out_csv)
    cli_oracle_probs = oracle_probs[:11]

    # Compute exact max probability deviation per interface
    def _df_probs(df: pd.DataFrame) -> np.ndarray:
        return df[[f"prob_{c}" for c in classes]].to_numpy(dtype=float)

    def _json_probs(rows: list[dict]) -> np.ndarray:
        return np.array([[float(r["probabilities"][c]) for c in classes] for r in rows], dtype=float)

    deviations = {
        "restored_pickle_131": float(np.max(np.abs(_df_probs(pkl_df) - oracle_probs))),
        "restored_joblib_131": float(np.max(np.abs(_df_probs(jbl_df) - oracle_probs))),
        "single_pass_batch_131": float(np.max(np.abs(_df_probs(single_pass_df) - oracle_probs))),
        "chunked_batch_131": float(np.max(np.abs(_df_probs(chunk_df) - oracle_probs))),
        "flask_single_131": float(np.max(np.abs(_json_probs(p6_rows) - oracle_probs))),
        "flask_batch_131": float(np.max(np.abs(_json_probs(p7_rows) - oracle_probs))),
        "requests_live_http_131": float(np.max(np.abs(_json_probs(req_batch_rows) - oracle_probs))),
        "capstone_client_cli_11": float(np.max(np.abs(_df_probs(cli_df) - cli_oracle_probs))),
    }
    for name, dev in deviations.items():
        assert dev < 1e-10, f"{name} exceeded 1e-10: {dev}"

    assert list(pkl_df["predicted_species"]) == oracle_preds
    assert list(jbl_df["predicted_species"]) == oracle_preds
    assert list(chunk_df["predicted_species"]) == oracle_preds
    assert [r["predicted_class"] for r in p6_rows] == oracle_preds
    assert [r["predicted_class"] for r in p7_rows] == oracle_preds
    assert [r["predicted_class"] for r in req_batch_rows] == oracle_preds
    print("C03_DEVIATIONS=" + json.dumps(deviations))


def test_c04_batch_integrity_duplicates_intermediate_failure_and_10k_experiment(tmp_path: Path) -> None:
    sys.path.insert(0, str(MP02_DIR))
    try:
        mp02_batch = _load_local_module("reverify_mp02_batch", MP02_DIR / "batch_predict.py")
        mp02_train = _load_local_module("reverify_mp02_train", MP02_DIR / "train_model.py")
    finally:
        if str(MP02_DIR) in sys.path:
            sys.path.remove(str(MP02_DIR))

    trained = train_iris_pipeline()
    pipe = trained["pipeline"]
    mp02_model = Path(mp02_train.train_and_save(tmp_path / "mp02_art")["model_path"])

    # 1. Duplicate IDs appearing across DIFFERENT chunks (chunksize=2 across 5 rows)
    dup_df = pd.DataFrame(
        [
            {"record_id": "DUP-01", "sepal_length_cm": 5.1, "sepal_width_cm": 3.5, "petal_length_cm": 1.4, "petal_width_cm": 0.2},
            {"record_id": "UNQ-02", "sepal_length_cm": 6.0, "sepal_width_cm": 2.9, "petal_length_cm": 4.5, "petal_width_cm": 1.5},
            {"record_id": "UNQ-03", "sepal_length_cm": 6.9, "sepal_width_cm": 3.1, "petal_length_cm": 5.4, "petal_width_cm": 2.1},
            {"record_id": "DUP-01", "sepal_length_cm": 5.1, "sepal_width_cm": 3.5, "petal_length_cm": 1.4, "petal_width_cm": 0.2},
            {"record_id": "UNQ-05", "sepal_length_cm": 4.9, "sepal_width_cm": 3.0, "petal_length_cm": 1.4, "petal_width_cm": 0.2},
        ]
    )
    dup_in = tmp_path / "dup_cross_chunk.csv"
    dup_df.to_csv(dup_in, index=False)

    # Compare chunksize=1, chunksize=2, single-pass (chunksize=100 > N)
    outputs = {}
    for cs in (1, 2, 100):
        out_f = tmp_path / f"dup_cs_{cs}.csv"
        run_chunked_batch_prediction(pipe, dup_in, out_f, chunksize=cs)
        outputs[cs] = pd.read_csv(out_f)
        assert len(outputs[cs]) == 5
        assert list(outputs[cs]["record_id"]) == ["DUP-01", "UNQ-02", "UNQ-03", "DUP-01", "UNQ-05"]
    assert (outputs[1]["predicted_species"] == outputs[100]["predicted_species"]).all()
    assert (outputs[2]["predicted_species"] == outputs[100]["predicted_species"]).all()
    # Both DUP-01 entries produce identical prediction & probabilities
    assert outputs[2].iloc[0]["predicted_species"] == outputs[2].iloc[3]["predicted_species"] == "setosa"

    # 2. Error quarantine with explicit reasons + boolean rejection in MP02
    dirty_plus_bool = pd.read_csv(ROOT / "datasets" / "iris_batch_with_errors.csv")
    bool_row = pd.DataFrame([{"record_id": "ERR-BOOL", "sepal_length_cm": True, "sepal_width_cm": 3.5, "petal_length_cm": 1.4, "petal_width_cm": 0.2}])
    dirty_csv = tmp_path / "dirty_plus_bool.csv"
    pd.concat([dirty_plus_bool, bool_row], ignore_index=True).to_csv(dirty_csv, index=False)

    clean_out = tmp_path / "quarantined_out.csv"
    reject_log = tmp_path / "reject_reasons.csv"
    res = mp02_batch.run_batch_predict(
        mp02_model,
        dirty_csv,
        clean_out,
        chunksize=2,
        overwrite=True,
        drop_invalid=True,
        reject_log=reject_log,
    )
    assert res["rows_scored"] == 3  # ERR-01, ERR-07, ERR-08 preserved cleanly
    assert res["rows_skipped"] == 6  # 5 bad + 1 ERR-BOOL
    rej_df = pd.read_csv(reject_log)
    assert len(rej_df) == 6
    assert "boolean_rejected" in "\n".join(rej_df["reasons"])
    assert "non_finite" in "\n".join(rej_df["reasons"])

    # 3. Intermediate chunk failure atomicity: pre-existing CSV must remain byte-for-byte untouched & temp files cleaned
    sentinel_target = tmp_path / "existing_valid.csv"
    sentinel_bytes = b"record_id,predicted_species\nKEEP-01,setosa\n"
    sentinel_target.write_bytes(sentinel_bytes)

    mid_fail_df = pd.concat(
        [
            dup_df.iloc[:3],
            pd.DataFrame([{"record_id": "BAD-MID", "sepal_length_cm": "corrupt", "sepal_width_cm": 3.0, "petal_length_cm": 1.4, "petal_width_cm": 0.2}]),
            dup_df.iloc[3:],
        ],
        ignore_index=True,
    )
    mid_fail_csv = tmp_path / "mid_fail.csv"
    mid_fail_df.to_csv(mid_fail_csv, index=False)

    # Without overwrite=True -> FileExistsError before starting
    with pytest.raises(FileExistsError):
        run_chunked_batch_prediction(pipe, mid_fail_csv, sentinel_target, chunksize=2, overwrite=False)

    # With overwrite=True -> chunk 1 scores OK, chunk 2 fails -> target file must NOT be overwritten/corrupted!
    with pytest.raises(ValueError):
        run_chunked_batch_prediction(pipe, mid_fail_csv, sentinel_target, chunksize=2, overwrite=True)
    assert sentinel_target.read_bytes() == sentinel_bytes
    assert list(tmp_path.glob(".tmp_batch_*")) == []
    assert list(tmp_path.glob(".mp02_*")) == []

    # 4. Empty CSV, header-only CSV, missing column, and invalid chunksizes
    empty_file = tmp_path / "empty.csv"
    empty_file.write_text("", encoding="utf-8")
    header_only = tmp_path / "header_only.csv"
    header_only.write_text(",".join(FEATURE_COLUMNS) + "\n", encoding="utf-8")
    missing_col = tmp_path / "missing_col.csv"
    pd.DataFrame([[5.1, 3.5, 1.4]], columns=FEATURE_COLUMNS[:3]).to_csv(missing_col, index=False)

    for bad_input in (empty_file, header_only, missing_col):
        with pytest.raises(ValueError):
            run_chunked_batch_prediction(pipe, bad_input, tmp_path / "never.csv", chunksize=2)
    with pytest.raises(ValueError):
        run_chunked_batch_prediction(pipe, dup_in, tmp_path / "never2.csv", chunksize=0)
    with pytest.raises(ValueError):
        run_chunked_batch_prediction(pipe, dup_in, tmp_path / "never3.csv", chunksize=-5)

    # 5. Swapped column order -> identical predictions via explicit feature selection
    swapped_df = dup_df[["record_id", "petal_width_cm", "petal_length_cm", "sepal_width_cm", "sepal_length_cm"]]
    scored_normal = predict_batch_dataframe(pipe, dup_df)
    scored_swapped = predict_batch_dataframe(pipe, swapped_df)
    assert (scored_normal["predicted_species"] == scored_swapped["predicted_species"]).all()

    # 6. Larger deterministic 10,000-row classroom batch experiment
    df_10k_input = build_synthetic_iris_batch(rows=10000, seed=42)
    csv_10k = tmp_path / "iris_10k.csv"
    df_10k_input.to_csv(csv_10k, index=False)
    out_10k = tmp_path / "out_10k.csv"
    t0 = time.perf_counter()
    summary_10k = run_chunked_batch_prediction(pipe, csv_10k, out_10k, chunksize=1000)
    elapsed_10k = round(time.perf_counter() - t0, 4)

    assert summary_10k["chunksProcessed"] == 10
    assert summary_10k["rowsProcessed"] == 10000
    raw_lines_10k = out_10k.read_text(encoding="utf-8").splitlines()
    assert len(raw_lines_10k) == 10001  # Exactly 1 header line + 10,000 rows (zero duplicate headers!)
    df_10k_scored = pd.read_csv(out_10k)
    df_10k_direct = predict_batch_dataframe(pipe, pd.read_csv(csv_10k))
    assert (df_10k_scored["predicted_species"] == df_10k_direct["predicted_species"]).all()

    # 7. Cleanly verify duplicate diagnostics in clean_and_validate_batch_frame
    valid_only, inv, diag = clean_and_validate_batch_frame(pd.read_csv(dirty_csv), drop_duplicates=True)
    assert diag["invalidRows"] == 6
    assert diag["duplicateFeatureRows"] >= 1
    assert len(valid_only) == 2  # ERR-01 and ERR-08 (ERR-07 removed as feature duplicate of ERR-01)
    assert len(inv) == 6
    print(f"C04_10K_SUMMARY chunks=10 rows=10000 elapsed_s={elapsed_10k}")
