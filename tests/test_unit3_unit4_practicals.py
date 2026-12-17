"""Verify Unit 3 (P21-P30) & Unit 4 (P31-P40) practicals, data cleaning, scaling, chunking & Flask routes."""

from __future__ import annotations

import importlib.util
import json
import subprocess
import sys
from pathlib import Path

import numpy as np
import pandas as pd
import pytest

from scripts.cloudml_ml import (
    FEATURE_COLUMNS,
    apply_standard_scaling,
    clean_and_validate_batch_frame,
    predict_batch_dataframe,
    run_chunked_batch_prediction,
    train_iris_pipeline,
    validate_api_batch_payload,
    validate_api_prediction_record,
)

ROOT = Path(__file__).resolve().parent.parent
U3_DIR = ROOT / "3_Projects_Presentations" / "Practical_Programs" / "Unit-3"
U4_DIR = ROOT / "3_Projects_Presentations" / "Practical_Programs" / "Unit-4"


def _load_mod(path: Path):
    spec = importlib.util.spec_from_file_location(path.stem, path)
    assert spec and spec.loader
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def test_unit3_and_unit4_manifests_exist() -> None:
    m3 = json.loads((U3_DIR / "manifest.json").read_text(encoding="utf-8"))
    m4 = json.loads((U4_DIR / "manifest.json").read_text(encoding="utf-8"))
    assert len(m3["practicals"]) == 10
    assert len(m4["practicals"]) == 10
    for item in m3["practicals"] + m4["practicals"]:
        assert (ROOT / item["filePath"]).exists()


def test_shared_chunked_batch_scaling_cleaning_and_api_validation(tmp_path: Path) -> None:
    trained = train_iris_pipeline(random_state=42, test_size=0.2)
    pipe = trained["pipeline"]
    scaler = pipe.named_steps["scaler"]

    # 1. Cleaning & invalid row isolation
    err_df = pd.read_csv(ROOT / "datasets" / "iris_batch_with_errors.csv")
    valid_df, invalid_rows, diag = clean_and_validate_batch_frame(err_df, drop_duplicates=True)
    assert diag == {"inputRows": 8, "validRows": 2, "invalidRows": 5, "duplicateFeatureRows": 1}
    assert len(invalid_rows) == 5
    assert len(valid_df) == 2

    # 2. StandardScaler manual parity & zero-variance safety
    sample = pd.DataFrame([[6.2, 2.8, 4.8, 1.8]], columns=FEATURE_COLUMNS)
    manual_scaled = apply_standard_scaling(sample, scaler.mean_.tolist(), scaler.scale_.tolist())
    sklearn_scaled = scaler.transform(sample)
    assert np.max(np.abs(manual_scaled.to_numpy() - sklearn_scaled)) <= 1e-12

    zero_var = apply_standard_scaling(sample, [6.2, 2.8, 4.8, 1.8], [0.0, 0.44, 0.0, 0.75])
    assert np.isfinite(zero_var.to_numpy()).all()
    assert float(zero_var.iloc[0, 0]) == 0.0

    # 3. Chunked vs non-chunked inference across 1,000 rows & atomic overwrite safety
    out_csv = tmp_path / "chunked_out.csv"
    res = run_chunked_batch_prediction(
        pipe,
        ROOT / "datasets" / "iris_cloud_batch_1000.csv",
        out_csv,
        chunksize=300,
    )
    assert res["chunksProcessed"] == 4
    assert res["rowsProcessed"] == 1000

    # Existing output refusal without overwrite=True
    with pytest.raises(FileExistsError):
        run_chunked_batch_prediction(pipe, ROOT / "datasets" / "iris_cloud_batch_1000.csv", out_csv)

    chunk_df = pd.read_csv(out_csv)
    direct_df = predict_batch_dataframe(pipe, pd.read_csv(ROOT / "datasets" / "iris_cloud_batch_1000.csv"))
    assert (chunk_df["record_id"] == direct_df["record_id"]).all()
    assert (chunk_df["predicted_species"] == direct_df["predicted_species"]).all()
    assert np.max(np.abs(chunk_df["confidence"].to_numpy() - direct_df["confidence"].to_numpy())) <= 1e-6

    # Empty CSV error handling
    empty_csv = tmp_path / "empty.csv"
    empty_csv.write_text("", encoding="utf-8")
    with pytest.raises(ValueError):
        run_chunked_batch_prediction(pipe, empty_csv, tmp_path / "never_written.csv")
    assert not (tmp_path / "never_written.csv").exists()

    # 4. Strict API schema validation (reject boolean, unexpected key, NaN, batch > 100)
    with pytest.raises(ValueError):
        validate_api_prediction_record({"sepal_length_cm": True, "sepal_width_cm": 3.5, "petal_length_cm": 1.4, "petal_width_cm": 0.2})
    with pytest.raises(ValueError):
        validate_api_prediction_record({"sepal_length_cm": 5.1, "sepal_width_cm": 3.5, "petal_length_cm": 1.4, "petal_width_cm": 0.2, "extra": 9})
    with pytest.raises(ValueError):
        validate_api_batch_payload({"records": [{"sepal_length_cm": 5.1, "sepal_width_cm": 3.5, "petal_length_cm": 1.4, "petal_width_cm": 0.2}] * 101}, max_batch=100)


@pytest.mark.parametrize(
    "script_path",
    sorted(U3_DIR.glob("p*.py")) + sorted(U4_DIR.glob("p*.py")),
    ids=lambda p: p.name,
)
def test_unit3_unit4_practicals_run_cleanly(script_path: Path) -> None:
    proc = subprocess.run(
        [sys.executable, str(script_path)],
        cwd=ROOT,
        capture_output=True,
        text=True,
        timeout=30,
        check=True,
    )
    assert proc.returncode == 0
    assert "===" in proc.stdout


def test_unit4_flask_and_requests_semantic_behaviors() -> None:
    p35 = _load_mod(U4_DIR / "p35_input_validation_api_errors.py")
    with p35.create_app().test_client() as client:
        assert client.post("/validate", data="bad", content_type="text/plain").status_code == 415
        assert client.post("/validate", data="{broken", content_type="application/json").status_code == 400
        assert client.post("/validate", json={"sepal_length_cm": True, "sepal_width_cm": 3.5, "petal_length_cm": 1.4, "petal_width_cm": 0.2}).status_code == 400
        assert client.post("/validate", json={"sepal_length_cm": -1.0, "sepal_width_cm": 3.5, "petal_length_cm": 1.4, "petal_width_cm": 0.2}).status_code == 422

    p38 = _load_mod(U4_DIR / "p38_consume_api_requests.py")
    live = p38.run_live_localhost_roundtrip()
    assert live["health"]["status"] == "ok"
    assert live["prediction"]["predicted_class"] == "virginica"
