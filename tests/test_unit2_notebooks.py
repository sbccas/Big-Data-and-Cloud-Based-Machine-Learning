"""Validate structure and local execution of all 4 Unit 2 notebooks."""

from __future__ import annotations

import json
from pathlib import Path
import nbformat
from nbclient import NotebookClient
import pytest

ROOT = Path(__file__).resolve().parent.parent
NB_DIR = ROOT / "notebooks" / "Unit-2"


def test_unit2_notebook_manifest_and_files() -> None:
    manifest = json.loads((ROOT / "notebooks" / "manifest.json").read_text(encoding="utf-8"))
    unit2_nbs = [n for n in manifest["notebooks"] if n["unit"] == 2]
    assert len(unit2_nbs) == 4
    for entry in unit2_nbs:
        assert (ROOT / entry["filePath"]).exists()


@pytest.mark.parametrize(
    "nb_filename",
    [
        "05_ML_Model_Training_and_Deployment_Workflow.ipynb",
        "06_Model_Serialization_using_Pickle.ipynb",
        "07_Model_Serialization_using_Joblib.ipynb",
        "08_Prediction_and_Probability_using_Deployed_Models.ipynb",
    ],
)
def test_unit2_notebook_cells_execute(nb_filename: str) -> None:
    nb_path = NB_DIR / nb_filename
    nb = nbformat.read(nb_path, as_version=4)
    nbformat.validate(nb)

    client = NotebookClient(
        nb,
        timeout=60,
        kernel_name="python3",
        resources={"metadata": {"path": str(ROOT)}},
    )
    executed = client.execute()
    code_cells = [c for c in executed.cells if c.cell_type == "code"]
    assert len(code_cells) >= 3
    for cell in code_cells:
        errors = [o for o in cell.outputs if o.output_type == "error"]
        assert not errors, f"Notebook {nb_filename} cell error: {errors}"
