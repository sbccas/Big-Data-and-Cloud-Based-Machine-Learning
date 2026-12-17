"""Verify standalone student resource portability and execution outside the repository (Units 2–4, MP01–03, Capstone)."""

from __future__ import annotations

import json
import os
import shutil
import socket
import subprocess
import sys
import time
import zipfile
from pathlib import Path

import nbformat
import pandas as pd
import requests

ROOT = Path(__file__).resolve().parent.parent


def test_practicals_and_notebooks_have_no_repo_local_imports() -> None:
    for unit in (2, 3, 4):
        prac_dir = ROOT / "3_Projects_Presentations" / "Practical_Programs" / f"Unit-{unit}"
        for py_file in sorted(prac_dir.glob("p*.py")):
            txt = py_file.read_text(encoding="utf-8")
            assert "cloudml_ml" not in txt
            assert "scripts." not in txt
            assert "C:\\" not in txt

        nb_dir = ROOT / "notebooks" / f"Unit-{unit}"
        for nb_file in sorted(nb_dir.glob("*.ipynb")):
            txt = nb_file.read_text(encoding="utf-8")
            assert "cloudml_ml" not in txt
            assert "C:\\\\" not in txt
            assert "/Users/" not in txt


def test_student_zip_packages_execute_outside_repo(tmp_path: Path) -> None:
    """Sync all student ZIP packages in review mode, extract outside repo, and execute standalone."""
    staged_public = tmp_path / "public"
    env = dict(os.environ)
    env["CLOUDML_REPO_ROOT"] = str(ROOT)
    env["CLOUDML_PUBLIC_DIR"] = str(staged_public)

    sync_res = subprocess.run(
        ["node", "scripts/sync-public-resources.mjs", "review"],
        cwd=ROOT / "website",
        env=env,
        capture_output=True,
        text=True,
        check=True,
    )
    assert "Synced" in sync_res.stdout

    pkg_dir = staged_public / "resources" / "packages"
    expected_zips = [
        "unit-2-practicals-package.zip",
        "unit-3-practicals-package.zip",
        "unit-4-practicals-package.zip",
        "mp01-iris-model-deployment-package.zip",
        "mp02-cloud-batch-prediction-package.zip",
        "mp03-flask-ml-prediction-api-package.zip",
        "capstone-cloud-ml-service-package.zip",
    ]
    for zip_name in expected_zips:
        zp = pkg_dir / zip_name
        assert zp.exists(), f"Missing ZIP package {zip_name}"
        with zipfile.ZipFile(zp, "r") as zf:
            names = zf.namelist()
            assert len(names) >= 3, f"{zip_name} unexpectedly small: {names}"
            assert any(n.endswith("README.md") for n in names), f"{zip_name} missing README.md"
            assert any(n.endswith("requirements.txt") for n in names), f"{zip_name} missing requirements.txt"
            for name in names:
                assert not name.endswith((".pkl", ".joblib")), f"Pre-generated binary artifact leaked in {zip_name}: {name}"
                assert "Faculty_Teaching_Guide" not in name, f"Restricted guide leaked in {zip_name}: {name}"
                data_txt = zf.read(name).decode("utf-8", errors="ignore")
                assert "C:\\\\" not in data_txt and "C:\\AI Projects" not in data_txt, f"Local path leaked in {zip_name}/{name}"
                assert "RESTRICTED_FACULTY_MARKER" not in data_txt
                assert "ghp_" not in data_txt and "AIza" not in data_txt
            print(f"C05_ZIP_MEMBERS {zip_name}={json.dumps(sorted(names))}")

    # 1. Unit 2 practicals ZIP + single-file fallback verification
    u2_extract = tmp_path / "student_u2"
    with zipfile.ZipFile(pkg_dir / "unit-2-practicals-package.zip", "r") as zf:
        zf.extractall(u2_extract)
    u2_root = u2_extract / "unit-2-practicals"
    for script_name in ["p11_train_classification_model.py", "p17_compare_pickle_joblib.py", "p20_reusable_model_pipeline.py"]:
        res = subprocess.run([sys.executable, str(u2_root / script_name)], cwd=u2_root, capture_output=True, text=True, check=True)
        assert res.returncode == 0

    lone_dir = tmp_path / "lone_downloads"
    lone_dir.mkdir(parents=True, exist_ok=True)
    for script_name in ["p18_predict_new_data.py", "p20_reusable_model_pipeline.py"]:
        copied = lone_dir / script_name
        shutil.copy2(u2_root / script_name, copied)
        subprocess.run([sys.executable, str(copied)], cwd=lone_dir, capture_output=True, text=True, check=True)

    # 2. Unit 3 practicals ZIP outside repo
    u3_extract = tmp_path / "student_u3"
    with zipfile.ZipFile(pkg_dir / "unit-3-practicals-package.zip", "r") as zf:
        zf.extractall(u3_extract)
    u3_root = u3_extract / "unit-3-practicals"
    assert (u3_root / "datasets" / "iris_cloud_batch_1000.csv").exists()
    for script_name in ["p23_read_large_csv_chunks.py", "p26_feature_scaling_standard_scaler.py", "p29_chunk_based_batch_prediction.py", "p30_store_prediction_results.py"]:
        subprocess.run([sys.executable, str(u3_root / script_name)], cwd=u3_root, capture_output=True, text=True, check=True)

    # 3. Unit 4 practicals ZIP outside repo
    u4_extract = tmp_path / "student_u4"
    with zipfile.ZipFile(pkg_dir / "unit-4-practicals-package.zip", "r") as zf:
        zf.extractall(u4_extract)
    u4_root = u4_extract / "unit-4-practicals"
    assert (u4_root / "datasets" / "iris_api_sample_request.json").exists()
    for script_name in ["p31_basic_flask_application.py", "p35_input_validation_api_errors.py", "p39_batch_prediction_api.py", "p40_end_to_end_api_client_csv.py"]:
        subprocess.run([sys.executable, str(u4_root / script_name)], cwd=u4_root, capture_output=True, text=True, check=True)

    # 4. MP01 ZIP outside repo
    mp1_extract = tmp_path / "student_mp01"
    with zipfile.ZipFile(pkg_dir / "mp01-iris-model-deployment-package.zip", "r") as zf:
        zf.extractall(mp1_extract)
    mp1_root = mp1_extract / "MP01_Iris_Model_Deployment"
    mp1_models = mp1_root / "artifacts"
    subprocess.run([sys.executable, "train_model.py", "--output-dir", str(mp1_models)], cwd=mp1_root, capture_output=True, text=True, check=True)
    cli_res = subprocess.run(
        [sys.executable, "predict_cli.py", "--model", str(mp1_models / "iris_pipeline.joblib"), "--serializer", "joblib", "--features", "5.1", "3.5", "1.4", "0.2"],
        cwd=mp1_root,
        capture_output=True,
        text=True,
        check=True,
    )
    assert "-> setosa |" in cli_res.stdout

    # 5. MP02 ZIP outside repo
    mp2_extract = tmp_path / "student_mp02"
    with zipfile.ZipFile(pkg_dir / "mp02-cloud-batch-prediction-package.zip", "r") as zf:
        zf.extractall(mp2_extract)
    mp2_root = mp2_extract / "MP02_Cloud_Batch_Prediction"
    subprocess.run([sys.executable, "train_model.py"], cwd=mp2_root, capture_output=True, text=True, check=True)
    subprocess.run(
        [
            sys.executable,
            "batch_predict.py",
            "--model",
            str(mp2_root / "artifacts" / "iris_pipeline.joblib"),
            "--input",
            "sample_inputs.csv",
            "--output",
            str(mp2_root / "preds.csv"),
            "--chunksize",
            "5",
            "--overwrite",
        ],
        cwd=mp2_root,
        capture_output=True,
        text=True,
        check=True,
    )
    assert (mp2_root / "preds.csv").exists()

    # 6. MP03 ZIP outside repo
    mp3_extract = tmp_path / "student_mp03"
    with zipfile.ZipFile(pkg_dir / "mp03-flask-ml-prediction-api-package.zip", "r") as zf:
        zf.extractall(mp3_extract)
    mp3_root = mp3_extract / "MP03_Flask_ML_Prediction_API"
    subprocess.run([sys.executable, "train_model.py"], cwd=mp3_root, capture_output=True, text=True, check=True)
    mp3_probe = subprocess.run(
        [
            sys.executable,
            "-c",
            "import json; from app import create_app; c = create_app().test_client(); "
            "r = c.post('/predict', json=json.load(open('sample_request.json'))); "
            "assert r.status_code == 200; print(r.get_json()['predicted_class'])",
        ],
        cwd=mp3_root,
        capture_output=True,
        text=True,
        check=True,
    )
    assert mp3_probe.stdout.strip() == "setosa"

    # 7. Flagship Capstone ZIP outside repo (preserving templates/index.html)
    cap_extract = tmp_path / "student_capstone"
    with zipfile.ZipFile(pkg_dir / "capstone-cloud-ml-service-package.zip", "r") as zf:
        zf.extractall(cap_extract)
    cap_root = cap_extract / "Cloud_Based_ML_Prediction_Service"
    assert (cap_root / "templates" / "index.html").exists()
    subprocess.run([sys.executable, "train_pipeline.py"], cwd=cap_root, capture_output=True, text=True, check=True)
    subprocess.run(
        [
            sys.executable,
            "batch_pipeline.py",
            "--model",
            str(cap_root / "artifacts" / "iris_pipeline.joblib"),
            "--input",
            "sample_inputs.csv",
            "--output",
            str(cap_root / "batch_out.csv"),
            "--chunksize",
            "4",
            "--overwrite",
        ],
        cwd=cap_root,
        capture_output=True,
        text=True,
        check=True,
    )
    cap_probe = subprocess.run(
        [
            sys.executable,
            "-c",
            "import json; from api_server import create_capstone_app; c = create_capstone_app().test_client(); "
            "h = c.get('/'); assert h.status_code == 200; "
            "r = c.post('/predict', json=json.load(open('sample_api_request.json'))); "
            "assert r.status_code == 200; print(json.dumps(r.get_json()))",
        ],
        cwd=cap_root,
        capture_output=True,
        text=True,
        check=True,
    )
    parsed = json.loads(cap_probe.stdout.strip())
    assert parsed["predicted_class"] == "setosa"

    # Full real HTTP server + Python CLI + HTML check using ONLY extracted capstone directory
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        cap_port = int(s.getsockname()[1])

    cap_proc = subprocess.Popen(
        [
            sys.executable,
            "api_server.py",
            "--model",
            str(cap_root / "artifacts" / "iris_pipeline.joblib"),
            "--host",
            "127.0.0.1",
            "--port",
            str(cap_port),
        ],
        cwd=cap_root,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
    )
    try:
        base_url = f"http://127.0.0.1:{cap_port}"
        deadline = time.monotonic() + 12.0
        while time.monotonic() < deadline:
            try:
                if requests.get(f"{base_url}/health", timeout=1.0).status_code == 200:
                    break
            except requests.RequestException:
                pass
            time.sleep(0.15)
        else:
            raise RuntimeError("Extracted Capstone Flask server failed to start.")

        ui_resp = requests.get(f"{base_url}/", timeout=5.0)
        assert ui_resp.status_code == 200
        assert "Predict Iris Species" in ui_resp.text
        assert "Ready (iris-logreg-v1.0.0)" in ui_resp.text

        single_cli = subprocess.run(
            [sys.executable, "client_cli.py", "--url", base_url, "--features", "6.2", "2.8", "4.8", "1.8"],
            cwd=cap_root,
            capture_output=True,
            text=True,
            check=True,
        )
        assert json.loads(single_cli.stdout)["predicted_class"] == "virginica"

        api_csv_out = cap_root / "api_client_out.csv"
        subprocess.run(
            [sys.executable, "client_cli.py", "--url", base_url, "--csv", "sample_inputs.csv", "--out", str(api_csv_out)],
            cwd=cap_root,
            capture_output=True,
            text=True,
            check=True,
        )
        api_df = pd.read_csv(api_csv_out)
        batch_df = pd.read_csv(cap_root / "batch_out.csv")
        assert len(api_df) == len(batch_df) >= 5
        assert (api_df["predicted_species"] == batch_df["predicted_species"]).all()
    finally:
        cap_proc.terminate()
        try:
            cap_proc.wait(timeout=5)
        except subprocess.TimeoutExpired:
            cap_proc.kill()
            cap_proc.wait(timeout=5)


def test_all_16_notebooks_cell_audit() -> None:
    """Verify exact local vs intentionally skipped OAuth cell counts across NB01-NB16."""
    manifest = json.loads((ROOT / "notebooks" / "manifest.json").read_text(encoding="utf-8"))
    rows = []
    for entry in manifest["notebooks"]:
        nb_path = ROOT / entry["filePath"]
        nb = nbformat.read(nb_path, as_version=4)
        code_cells = [c for c in nb.cells if c.cell_type == "code"]
        skipped_oauth = [
            c for c in code_cells if "colab-interactive-auth" in c.get("metadata", {}).get("tags", [])
        ]
        executed_locally = len(code_cells) - len(skipped_oauth)
        assert executed_locally >= 2
        rows.append(
            {
                "id": entry["id"],
                "file": nb_path.name,
                "totalCodeCells": len(code_cells),
                "executedLocally": executed_locally,
                "skippedOauth": len(skipped_oauth),
            }
        )
    print(f"C05_NB_AUDIT={json.dumps(rows)}")

