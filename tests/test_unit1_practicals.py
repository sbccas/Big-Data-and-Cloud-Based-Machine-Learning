"""Execution and functional tests for all 10 Unit 1 recommended practicals."""

from __future__ import annotations

import importlib.util
import json
import subprocess
import sys
from pathlib import Path
import pytest


ROOT = Path(__file__).resolve().parent.parent
PRACTICAL_DIR = ROOT / "3_Projects_Presentations" / "Practical_Programs" / "Unit-1"


def load_module(filename: str):
    path = PRACTICAL_DIR / filename
    spec = importlib.util.spec_from_file_location(path.stem, path)
    assert spec and spec.loader
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def test_manifest_lists_10_unit1_practicals() -> None:
    manifest = json.loads((PRACTICAL_DIR / "manifest.json").read_text(encoding="utf-8"))
    assert len(manifest["practicals"]) == 10
    for item in manifest["practicals"]:
        assert (ROOT / item["filePath"]).exists()


@pytest.mark.parametrize(
    "script_name",
    [
        "p01_inspect_working_directory.py",
        "p02_list_files_and_directories.py",
        "p03_read_text_file_open.py",
        "p04_load_csv_dataset.py",
        "p05_load_json_dataset.py",
        "p06_access_remote_csv.py",
        "p07_explore_dataset_structure.py",
        "p08_process_dataset_chunks.py",
        "p09_mount_google_drive_colab.py",
        "p10_manage_drive_datasets.py",
    ],
)
def test_practical_scripts_run_cleanly(script_name: str) -> None:
    res = subprocess.run(
        [sys.executable, str(PRACTICAL_DIR / script_name)],
        cwd=str(ROOT),
        capture_output=True,
        text=True,
        check=False,
    )
    assert res.returncode == 0, f"{script_name} failed:\n{res.stderr}"
    assert len(res.stdout.strip()) > 0


def test_practical_outputs_and_invariants(tmp_path: Path) -> None:
    p02 = load_module("p02_list_files_and_directories.py")
    grouped = p02.list_dataset_files(ROOT / "datasets")
    assert "cloud_storage_inventory.csv" in grouped["csv"]
    assert "cloud_ml_jobs.json" in grouped["json"]

    p03 = load_module("p03_read_text_file_open.py")
    summary = p03.read_text_summary(ROOT / "datasets" / "student_cloud_notes.txt")
    assert summary["line_count"] == 6

    p04 = load_module("p04_load_csv_dataset.py")
    shape, _ = p04.summarize_cloud_inventory(ROOT / "datasets" / "cloud_storage_inventory.csv")
    assert shape == (12, 10)

    p05 = load_module("p05_load_json_dataset.py")
    jshape, completed = p05.load_cloud_jobs(ROOT / "datasets" / "cloud_ml_jobs.json")
    assert jshape == (8, 8)
    assert len(completed) == 6
    assert len(p05.parse_ndjson_demo()) == 2

    p06 = load_module("p06_access_remote_csv.py")
    http_df = p06.fetch_csv_from_local_http_fixture(ROOT / "datasets")
    assert http_df.shape == (12, 10)

    p08 = load_module("p08_process_dataset_chunks.py")
    stats = p08.aggregate_telemetry_in_chunks(
        ROOT / "datasets" / "sensor_telemetry_large_sample.csv", chunksize=100
    )
    assert stats["chunk_count"] == 5
    assert stats["total_rows"] == 500

    p09 = load_module("p09_mount_google_drive_colab.py")
    mode, path = p09.resolve_cloud_data_dir(local_fallback=ROOT / "datasets")
    assert mode == "local_fallback"
    assert Path(path).exists()

    p10 = load_module("p10_manage_drive_datasets.py")
    res = p10.organize_and_filter_public_datasets(
        raw_dir=ROOT / "datasets", output_base_dir=tmp_path
    )
    assert res["public_rows_saved"] == 4
    assert Path(str(res["output_path"])).exists()
