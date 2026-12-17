"""Validate structure and locally runnable execution of Unit 1 notebooks."""

from __future__ import annotations

import json
from pathlib import Path
import nbformat
from nbclient import NotebookClient
import pytest


ROOT = Path(__file__).resolve().parent.parent
NB_DIR = ROOT / "notebooks" / "Unit-1"


def test_notebook_manifest_and_files() -> None:
    manifest = json.loads((ROOT / "notebooks" / "manifest.json").read_text(encoding="utf-8"))
    unit1_notebooks = [entry for entry in manifest["notebooks"] if entry.get("unit") == 1]
    assert len(unit1_notebooks) == 4
    for entry in manifest["notebooks"]:
        assert (ROOT / entry["filePath"]).exists()


@pytest.mark.parametrize(
    "nb_filename",
    [
        "01_Introduction_to_Cloud_Computing_and_Cloud_Data_Workflows.ipynb",
        "02_Cloud_Storage_and_Large_Dataset_Handling.ipynb",
        "03_Google_Colab_and_Google_Drive_Integration.ipynb",
        "04_Practical_File_Access_and_Pandas_Functions.ipynb",
    ],
)
def test_notebook_local_cells_execute(nb_filename: str) -> None:
    nb_path = NB_DIR / nb_filename
    nb = nbformat.read(nb_path, as_version=4)
    nbformat.validate(nb)

    # Filter out Colab-only interactive OAuth mount cells while preserving local fallback cells
    local_nb = nbformat.v4.new_notebook(
        cells=[
            c
            for c in nb.cells
            if "colab-interactive-auth" not in c.metadata.get("tags", [])
        ],
        metadata=nb.metadata,
    )

    client = NotebookClient(
        local_nb,
        timeout=60,
        kernel_name="python3",
        resources={"metadata": {"path": str(ROOT)}},
    )
    executed = client.execute()

    code_cells = [c for c in executed.cells if c.cell_type == "code"]
    assert len(code_cells) >= 2
    for cell in code_cells:
        errors = [o for o in cell.outputs if o.output_type == "error"]
        assert not errors, f"Notebook {nb_filename} cell error: {errors}"
