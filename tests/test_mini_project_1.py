"""End-to-end tests for Mini Project 1 (MP01_Iris_Model_Deployment)."""

from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MP01_DIR = ROOT / "3_Projects_Presentations" / "Mini_Projects" / "MP01_Iris_Model_Deployment"


def test_mp01_train_and_cli_inference_across_processes(tmp_path: Path) -> None:
    artifacts_dir = tmp_path / "artifacts"
    train_res = subprocess.run(
        [sys.executable, str(MP01_DIR / "train_model.py"), "--output-dir", str(artifacts_dir)],
        cwd=str(MP01_DIR),
        capture_output=True,
        text=True,
        check=True,
    )
    assert "Test Accuracy: 0.9333" in train_res.stdout
    meta = json.loads((artifacts_dir / "model_metadata.json").read_text(encoding="utf-8"))
    assert meta["roundTripMaxDiffPickle"] == 0.0
    assert meta["roundTripMaxDiffJoblib"] == 0.0

    # Predict CSV using Joblib in separate process
    csv_res = subprocess.run(
        [
            sys.executable,
            str(MP01_DIR / "predict_cli.py"),
            "--model",
            str(artifacts_dir / "iris_pipeline.joblib"),
            "--csv",
            str(MP01_DIR / "sample_inputs.csv"),
        ],
        cwd=str(MP01_DIR),
        capture_output=True,
        text=True,
        check=True,
    )
    assert "-> setosa" in csv_res.stdout
    assert "-> virginica" in csv_res.stdout

    # Predict single flower using Pickle in separate process
    pkl_res = subprocess.run(
        [
            sys.executable,
            str(MP01_DIR / "predict_cli.py"),
            "--model",
            str(artifacts_dir / "iris_pipeline.pkl"),
            "--serializer",
            "pickle",
            "--features",
            "5.1",
            "3.5",
            "1.4",
            "0.2",
        ],
        cwd=str(MP01_DIR),
        capture_output=True,
        text=True,
        check=True,
    )
    assert "-> setosa" in pkl_res.stdout
