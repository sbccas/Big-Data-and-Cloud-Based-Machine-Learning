"""Integration, HTTP contract, and cross-interface parity tests for MP02, MP03, and Capstone."""

from __future__ import annotations

import importlib.util
import json
import subprocess
import sys
import threading
from pathlib import Path
import numpy as np
import pandas as pd
import pytest
import requests
from werkzeug.serving import make_server

from scripts.cloudml_ml import (
    FEATURE_COLUMNS,
    load_trusted_model_joblib,
    load_trusted_model_pickle,
    predict_batch_dataframe,
    run_chunked_batch_prediction,
    train_iris_pipeline,
)

ROOT = Path(__file__).resolve().parent.parent
MP02_DIR = ROOT / "3_Projects_Presentations" / "Mini_Projects" / "MP02_Cloud_Batch_Prediction"
MP03_DIR = ROOT / "3_Projects_Presentations" / "Mini_Projects" / "MP03_Flask_ML_Prediction_API"
CAP_DIR = ROOT / "3_Projects_Presentations" / "Capstone_Project" / "Cloud_Based_ML_Prediction_Service"


def _add_sys_path(folder: Path) -> None:
    if str(folder) not in sys.path:
        sys.path.insert(0, str(folder))


def test_mp02_chunked_empty_invalid_and_parity(tmp_path: Path) -> None:
    art_dir = tmp_path / "mp02_art"
    subprocess.run(
        [sys.executable, str(MP02_DIR / "train_model.py"), "--output-dir", str(art_dir)],
        cwd=MP02_DIR,
        check=True,
    )
    model_file = art_dir / "iris_pipeline.joblib"
    assert model_file.exists()

    # Run with chunksize=7 (partial final chunk across 30 rows) vs chunksize=100 (> total rows)
    out_small_chunks = tmp_path / "out_chunk7.csv"
    out_one_chunk = tmp_path / "out_chunk100.csv"
    subprocess.run(
        [
            sys.executable,
            str(MP02_DIR / "batch_predict.py"),
            "--model",
            str(model_file),
            "--input",
            str(MP02_DIR / "sample_inputs.csv"),
            "--output",
            str(out_small_chunks),
            "--chunksize",
            "7",
        ],
        cwd=MP02_DIR,
        check=True,
    )
    subprocess.run(
        [
            sys.executable,
            str(MP02_DIR / "batch_predict.py"),
            "--model",
            str(model_file),
            "--input",
            str(MP02_DIR / "sample_inputs.csv"),
            "--output",
            str(out_one_chunk),
            "--chunksize",
            "100",
        ],
        cwd=MP02_DIR,
        check=True,
    )

    df_small = pd.read_csv(out_small_chunks)
    df_large = pd.read_csv(out_one_chunk)
    assert len(df_small) == 30
    assert (df_small["record_id"] == df_large["record_id"]).all()
    assert (df_small["predicted_species"] == df_large["predicted_species"]).all()

    # Verify strict failure on invalid CSV without --drop-invalid, vs recovery with --drop-invalid
    fail_proc = subprocess.run(
        [
            sys.executable,
            str(MP02_DIR / "batch_predict.py"),
            "--model",
            str(model_file),
            "--input",
            str(MP02_DIR / "sample_invalid_inputs.csv"),
            "--output",
            str(tmp_path / "fail_out.csv"),
        ],
        cwd=MP02_DIR,
        capture_output=True,
        text=True,
    )
    assert fail_proc.returncode != 0
    assert not (tmp_path / "fail_out.csv").exists()

    drop_out = tmp_path / "clean_drop_out.csv"
    subprocess.run(
        [
            sys.executable,
            str(MP02_DIR / "batch_predict.py"),
            "--model",
            str(model_file),
            "--input",
            str(MP02_DIR / "sample_invalid_inputs.csv"),
            "--output",
            str(drop_out),
            "--drop-invalid",
        ],
        cwd=MP02_DIR,
        check=True,
    )
    assert len(pd.read_csv(drop_out)) == 3  # ERR-01, ERR-07, ERR-08 valid numeric measurements


def _load_local_mp_module(unique_name: str, file_path: Path):
    spec = importlib.util.spec_from_file_location(unique_name, file_path)
    assert spec and spec.loader
    module = importlib.util.module_from_spec(spec)
    sys.modules[unique_name] = module
    spec.loader.exec_module(module)
    return module


def test_mp03_api_contract_error_cases_and_live_http(tmp_path: Path) -> None:
    _add_sys_path(MP03_DIR)
    mp03_train = _load_local_mp_module("mp03_local_train", MP03_DIR / "train_model.py")
    mp03_app = _load_local_mp_module("mp03_local_app", MP03_DIR / "app.py")
    mp03_client = _load_local_mp_module("mp03_local_client", MP03_DIR / "predict_client.py")

    model_file = mp03_train.train_and_export(tmp_path / "mp03_art")

    # 1. Unavailable model returns 503 safely
    app_unavail = mp03_app.create_app(model_path=None, model_obj=None)
    with app_unavail.test_client() as c_down:
        assert c_down.get("/health").status_code == 503
        assert c_down.post("/predict", json={"sepal_length_cm": 5.1, "sepal_width_cm": 3.5, "petal_length_cm": 1.4, "petal_width_cm": 0.2}).status_code == 503

    # 2. Full contract & edge status checks via test_client
    app_ok = mp03_app.create_app(model_path=model_file)
    with app_ok.test_client() as client:
        assert client.get("/health").status_code == 200
        info = client.get("/model-info")
        assert info.status_code == 200
        assert "artifacts" not in json.dumps(info.get_json())
        assert client.get("/missing-route").status_code == 404
        assert client.get("/predict").status_code == 405
        assert client.post("/predict", data="text", content_type="text/plain").status_code == 415
        assert client.post("/predict", data="{bad", content_type="application/json").status_code == 400
        assert client.post("/predict", json={"sepal_length_cm": True, "sepal_width_cm": 3.5, "petal_length_cm": 1.4, "petal_width_cm": 0.2}).status_code == 400
        assert client.post("/predict", json={"sepal_length_cm": 5.1, "sepal_width_cm": 3.5, "petal_length_cm": 1.4, "petal_width_cm": 0.2, "bad_key": 1}).status_code == 400
        assert client.post("/predict", json={"sepal_length_cm": -1, "sepal_width_cm": 3.5, "petal_length_cm": 1.4, "petal_width_cm": 0.2}).status_code == 422
        oversized_str = "x" * (70 * 1024)
        assert client.post("/predict", data=oversized_str, content_type="application/json").status_code == 413
        batch_101 = [{"sepal_length_cm": 5.1, "sepal_width_cm": 3.5, "petal_length_cm": 1.4, "petal_width_cm": 0.2}] * 101
        assert client.post("/predict-batch", json={"records": batch_101}).status_code == 422

    # 3. Live localhost TCP HTTP call with MP03 Requests client
    server = make_server("127.0.0.1", 0, app_ok)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{server.server_port}"
    try:
        single_req = json.loads((MP03_DIR / "sample_request.json").read_text(encoding="utf-8"))
        batch_req = json.loads((MP03_DIR / "sample_batch_request.json").read_text(encoding="utf-8"))
        s_resp = mp03_client.query_single(base, single_req)
        b_resp = mp03_client.query_batch(base, batch_req)
        assert s_resp["predicted_class"] == "setosa"
        assert b_resp["count"] == 3
        assert [p["predicted_class"] for p in b_resp["predictions"]] == ["setosa", "versicolor", "virginica"]
    finally:
        server.shutdown()
        server.server_close()


def test_capstone_8_path_cross_interface_prediction_parity(tmp_path: Path) -> None:
    """Verify exact <1e-10 numerical parity across Python, Pickle, Joblib, Chunk CSV, Flask, Requests, & Browser fixture."""
    _add_sys_path(CAP_DIR)
    import service_core as cap_core  # type: ignore[import-not-found]
    import api_server as cap_api  # type: ignore[import-not-found]
    import client_cli as cap_client  # type: ignore[import-not-found]

    art_dir = tmp_path / "cap_art"
    trained_info = cap_core.train_and_persist_models(art_dir)
    assert Path(trained_info["pickle_path"]).exists()
    assert Path(trained_info["joblib_path"]).exists()

    # Load benchmark inputs from the 11-row reference fixture + Iris browser fixture
    fixture = json.loads((ROOT / "datasets" / "iris_model_fixture.json").read_text(encoding="utf-8"))
    ref_cases = fixture["referenceCases"]
    ref_df = pd.DataFrame([c["input"] for c in ref_cases], columns=FEATURE_COLUMNS)
    ref_csv = tmp_path / "ref_11.csv"
    ref_df.insert(0, "record_id", [c["sampleId"] for c in ref_cases])
    ref_df.to_csv(ref_csv, index=False)

    # Path 1: Direct fitted Python pipeline (shared core)
    direct_pipe = train_iris_pipeline()["pipeline"]
    p1_df = predict_batch_dataframe(direct_pipe, ref_df)

    # Path 2: Restored Pickle pipeline
    pkl_pipe = load_trusted_model_pickle(trained_info["pickle_path"])
    p2_df = cap_core.score_dataframe(pkl_pipe, ref_df)

    # Path 3: Restored Joblib pipeline
    jbl_pipe = load_trusted_model_joblib(trained_info["joblib_path"])
    p3_df = cap_core.score_dataframe(jbl_pipe, ref_df)

    # Path 4: Chunked CSV batch prediction (chunksize=4 -> 3 chunks)
    chunk_out = tmp_path / "chunk_11.csv"
    run_chunked_batch_prediction(jbl_pipe, ref_csv, chunk_out, chunksize=4)
    p4_df = pd.read_csv(chunk_out)

    # Paths 5 & 6: Flask test_client (/predict and /predict-batch + GET / UI HTML)
    app = cap_api.create_capstone_app(model_path=trained_info["joblib_path"])
    with app.test_client() as client:
        assert client.get("/").status_code == 200
        p5_single = [
            client.post("/predict", json={col: float(row[col]) for col in FEATURE_COLUMNS}).get_json()
            for _, row in ref_df.iterrows()
        ]
        p6_batch = client.post(
            "/predict-batch",
            json={"records": [{col: float(row[col]) for col in FEATURE_COLUMNS} for _, row in ref_df.iterrows()]},
        ).get_json()["predictions"]

    # Path 7: Live localhost HTTP + Python Requests client CSV export
    server = make_server("127.0.0.1", 0, app)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    api_out_csv = tmp_path / "api_11.csv"
    try:
        base_url = f"http://127.0.0.1:{server.server_port}"
        p7_df = cap_client.predict_csv_via_api(base_url, ref_csv, api_out_csv)
        single_http = cap_client.predict_single_via_api(base_url, ref_cases[6]["input"])  # IRIS-07
        assert single_http["predicted_class"] == "virginica"

        # Verify timeout handling on closed/unreachable localhost port or tight timeout
        with pytest.raises(requests.exceptions.RequestException):
            requests.get("http://127.0.0.1:9/health", timeout=0.2)
    finally:
        server.shutdown()
        server.server_close()

    # Path 8 verification against expected reference browser fixture probabilities (< 1e-10)
    classes = ["setosa", "versicolor", "virginica"]
    max_diff = 0.0
    for idx, rc in enumerate(ref_cases):
        expected_cls = rc["expectedClass"]
        expected_probs = np.array(rc["expectedProbabilities"], dtype=float)
        assert p1_df.iloc[idx]["predicted_species"] == expected_cls
        assert p2_df.iloc[idx]["predicted_species"] == expected_cls
        assert p3_df.iloc[idx]["predicted_species"] == expected_cls
        assert p4_df.iloc[idx]["predicted_species"] == expected_cls
        assert p5_single[idx]["predicted_class"] == expected_cls
        assert p6_batch[idx]["predicted_class"] == expected_cls
        assert p7_df.iloc[idx]["predicted_species"] == expected_cls

        for probs_src in [
            [p2_df.iloc[idx][f"prob_{c}"] for c in classes],
            [p3_df.iloc[idx][f"prob_{c}"] for c in classes],
            [p5_single[idx]["probabilities"][c] for c in classes],
            [p6_batch[idx]["probabilities"][c] for c in classes],
            [p7_df.iloc[idx][f"prob_{c}"] for c in classes],
        ]:
            max_diff = max(max_diff, float(np.max(np.abs(np.array(probs_src, dtype=float) - expected_probs))))

    assert max_diff < 1e-10
