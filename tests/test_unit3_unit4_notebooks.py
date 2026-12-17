"""Validate structure and execute all locally runnable Unit 3 (NB09-NB12) & Unit 4 (NB13-NB16) notebooks."""

from __future__ import annotations

import json
from pathlib import Path
import nbformat
from nbclient import NotebookClient
import pytest

ROOT = Path(__file__).resolve().parent.parent
NB_PATHS = [
    ROOT / "notebooks" / "Unit-3" / "09_Accessing_Cloud_and_Remote_Datasets.ipynb",
    ROOT / "notebooks" / "Unit-3" / "10_Managing_Large_Datasets_with_Pandas_and_Chunk_Processing.ipynb",
    ROOT / "notebooks" / "Unit-3" / "11_Data_Preprocessing_and_Feature_Scaling_for_Prediction.ipynb",
    ROOT / "notebooks" / "Unit-3" / "12_Batch_Prediction_and_Exporting_Results.ipynb",
    ROOT / "notebooks" / "Unit-4" / "13_Understanding_APIs_HTTP_and_JSON.ipynb",
    ROOT / "notebooks" / "Unit-4" / "14_Creating_a_Machine_Learning_API_using_Flask.ipynb",
    ROOT / "notebooks" / "Unit-4" / "15_Consuming_ML_APIs_using_Python_Requests.ipynb",
    ROOT / "notebooks" / "Unit-4" / "16_End_to_End_API_Prediction_Workflow.ipynb",
]


def test_all_16_notebooks_present_in_manifest() -> None:
    manifest = json.loads((ROOT / "notebooks" / "manifest.json").read_text(encoding="utf-8"))
    assert len(manifest["notebooks"]) == 16
    u3 = [n for n in manifest["notebooks"] if n["unit"] == 3]
    u4 = [n for n in manifest["notebooks"] if n["unit"] == 4]
    assert len(u3) == 4
    assert len(u4) == 4
    for entry in manifest["notebooks"]:
        nb_file = ROOT / entry["filePath"]
        assert nb_file.exists()
        txt = nb_file.read_text(encoding="utf-8")
        assert "cloudml_ml" not in txt
        assert "C:\\\\" not in txt


@pytest.mark.parametrize("nb_path", NB_PATHS, ids=lambda p: p.name)
def test_unit3_and_unit4_notebook_cells_execute(nb_path: Path) -> None:
    nb = nbformat.read(nb_path, as_version=4)
    # Strip optional interactive OAuth Drive mount cell from unattended automated run
    nb_local = nbformat.from_dict(nb)
    nb_local["cells"] = [
        cell
        for cell in nb["cells"]
        if "colab-interactive-auth" not in cell.get("metadata", {}).get("tags", [])
    ]
    client = NotebookClient(
        nb_local,
        timeout=60,
        kernel_name="python3",
        resources={"metadata": {"path": str(nb_path.parent)}},
    )
    executed = client.execute()
    code_cells = [c for c in executed.cells if c.cell_type == "code"]
    assert len(code_cells) >= 2
    for cell in code_cells:
        assert not any(out.get("output_type") == "error" for out in cell.get("outputs", []))
