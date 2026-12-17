"""Generate the four Unit 1 Jupyter/Colab notebooks cleanly using nbformat."""

from __future__ import annotations

from pathlib import Path
import nbformat as nbf


OUT_DIR = Path("notebooks/Unit-1")
OUT_DIR.mkdir(parents=True, exist_ok=True)


def make_nb(cells: list[nbf.NotebookNode]) -> nbf.NotebookNode:
    nb = nbf.v4.new_notebook(cells=cells)
    nb["metadata"]["kernelspec"] = {
        "display_name": "Python 3",
        "language": "python",
        "name": "python3",
    }
    nb["metadata"]["language_info"] = {"name": "python", "version": "3.10+"}
    return nb


def path_helper_cell() -> nbf.NotebookNode:
    return nbf.v4.new_code_cell(
        """from pathlib import Path

# Locate datasets/ whether executed from repo root or notebooks/Unit-1/
DATA_DIR = Path("datasets") if Path("datasets").exists() else Path("../../datasets")
print("Resolved DATA_DIR:", DATA_DIR.resolve())"""
    )


def build_nb01() -> None:
    cells = [
        nbf.v4.new_markdown_cell(
            "# NB01 — Introduction to Cloud Computing and Cloud Data Workflows\n\n"
            "**Subject 603 — Big Data and Cloud-Based Machine Learning (Unit 1: 1.1.1 – 1.1.3)**\n\n"
            "This notebook contrasts local workstation limits against cloud computing architectures across AWS, Google Cloud, and Microsoft Azure."
        ),
        nbf.v4.new_markdown_cell("## 1. Inspect Local Runtime Hardware"),
        nbf.v4.new_code_cell(
            """import os
import platform

print("OS Platform:", platform.system(), platform.release())
print("Python Version:", platform.python_version())
print("CPU Cores Visible:", os.cpu_count())"""
        ),
        nbf.v4.new_markdown_cell(
            "## 2. Cloud Platform Comparison Matrix (1.1.3)\n"
            "Compare equivalent services across the three official syllabus cloud platforms."
        ),
        nbf.v4.new_code_cell(
            """import pandas as pd

cloud_comparison = pd.DataFrame([
    {"Provider": "AWS", "Object_Storage": "Amazon S3", "Compute_VM": "Amazon EC2", "ML_Notebooks": "SageMaker Studio"},
    {"Provider": "Google Cloud", "Object_Storage": "Google Cloud Storage", "Compute_VM": "Compute Engine", "ML_Notebooks": "Google Colab / Vertex AI"},
    {"Provider": "Microsoft Azure", "Object_Storage": "Azure Blob Storage", "Compute_VM": "Azure VMs", "ML_Notebooks": "Azure ML Studio"},
])
cloud_comparison"""
        ),
        nbf.v4.new_markdown_cell(
            "## 3. Student Practice Activity\n"
            "Modify the comparison dictionary to add a column `Course_Use_Case` describing where each platform fits best for a B.Sc. Data Science project."
        ),
    ]
    nbf.write(make_nb(cells), OUT_DIR / "01_Introduction_to_Cloud_Computing_and_Cloud_Data_Workflows.ipynb")


def build_nb02() -> None:
    cells = [
        nbf.v4.new_markdown_cell(
            "# NB02 — Cloud Storage and Large Dataset Handling\n\n"
            "**Subject 603 — Big Data and Cloud-Based Machine Learning (Unit 1: 1.2.1 – 1.2.3)**\n\n"
            "Explore cloud dataset metadata, storage tiers, and memory-bounded chunked CSV reading."
        ),
        path_helper_cell(),
        nbf.v4.new_markdown_cell("## 1. Analyze Multi-Cloud Storage Inventory"),
        nbf.v4.new_code_cell(
            """import pandas as pd

inv = pd.read_csv(DATA_DIR / "cloud_storage_inventory.csv")
print("Rows & Columns:", inv.shape)
inv.groupby("cloud_provider")[["size_mb", "row_count"]].sum()"""
        ),
        nbf.v4.new_markdown_cell("## 2. Stream a Larger Telemetry Dataset in Chunks (`chunksize=100`)"),
        nbf.v4.new_code_cell(
            """total_rows = 0
cpu_sum = 0.0
chunks = 0

for chunk in pd.read_csv(DATA_DIR / "sensor_telemetry_large_sample.csv", chunksize=100):
    chunks += 1
    total_rows += len(chunk)
    cpu_sum += float(chunk["cpu_pct"].sum())

print(f"Processed {total_rows} rows in {chunks} chunks | Mean CPU % = {cpu_sum / total_rows:.2f}")"""
        ),
        nbf.v4.new_markdown_cell(
            "## 3. Student Practice Activity\n"
            "Filter `inv` to show only datasets where `public_access == True` and compute their combined `size_mb`."
        ),
    ]
    nbf.write(make_nb(cells), OUT_DIR / "02_Cloud_Storage_and_Large_Dataset_Handling.ipynb")


def build_nb03() -> None:
    colab_auth_cell = nbf.v4.new_code_cell(
        """# [Interactive Google Colab Only — Requires Live Google OAuth]
# Run this cell manually when executing inside https://colab.research.google.com/
from google.colab import drive
drive.mount("/content/drive")
print("Mounted Google Drive at /content/drive")"""
    )
    colab_auth_cell["metadata"]["tags"] = ["colab-interactive-auth"]

    cells = [
        nbf.v4.new_markdown_cell(
            "# NB03 — Google Colab and Google Drive Integration\n\n"
            "**Subject 603 — Big Data and Cloud-Based Machine Learning (Unit 1: 1.3.1 – 1.3.3, 1.4.1)**\n\n"
            "Separates the interactive Colab `drive.mount()` cell from portable local/cloud execution."
        ),
        nbf.v4.new_markdown_cell(
            "## 1. Interactive Colab Mount Cell (Manual Execution in Google Colab)\n"
            "Do not run unattended locally because `google.colab` exists only inside Google Colab."
        ),
        colab_auth_cell,
        nbf.v4.new_markdown_cell("## 2. Portable Environment Detection (Colab + Local Fallback)"),
        nbf.v4.new_code_cell(
            """import os
from pathlib import Path

try:
    import google.colab  # noqa: F401
    ENV_NAME = "Google Colab"
    DATA_DIR = Path("/content/drive/MyDrive/Subject_603/datasets")
except ImportError:
    ENV_NAME = "Local Python Environment"
    DATA_DIR = Path("datasets") if Path("datasets").exists() else Path("../../datasets")

print("Active Environment:", ENV_NAME)
print("Target Dataset Directory:", DATA_DIR)
if DATA_DIR.exists():
    print("Files visible:", sorted(os.listdir(DATA_DIR)))"""
        ),
        nbf.v4.new_markdown_cell("## 3. Organize Raw vs. Processed Cloud Folders (Local Simulation)"),
        nbf.v4.new_code_cell(
            """import tempfile
import pandas as pd

with tempfile.TemporaryDirectory() as tmp_drive:
    processed_dir = Path(tmp_drive) / "Subject_603" / "datasets" / "processed"
    os.makedirs(processed_dir, exist_ok=True)
    df = pd.read_csv(DATA_DIR / "cloud_storage_inventory.csv")
    public_df = df[df["public_access"] == True]
    out_csv = processed_dir / "public_datasets.csv"
    public_df.to_csv(out_csv, index=False)
    print("Saved rows:", len(public_df), "| Contents:", os.listdir(processed_dir))"""
        ),
        nbf.v4.new_markdown_cell(
            "## 4. Student Practice Activity\n"
            "Inside your Google Drive, create `MyDrive/Subject_603/datasets/raw` and `processed`, upload `cloud_storage_inventory.csv`, and verify the path using `os.listdir()`."
        ),
    ]
    nbf.write(make_nb(cells), OUT_DIR / "03_Google_Colab_and_Google_Drive_Integration.ipynb")


def build_nb04() -> None:
    cells = [
        nbf.v4.new_markdown_cell(
            "# NB04 — Practical File Access and Pandas Functions\n\n"
            "**Subject 603 — Big Data and Cloud-Based Machine Learning (Unit 1: 1.4.2 – 1.4.3)**\n\n"
            "Hands-on practice with `os.listdir()`, `open()`, `pandas.read_csv()`, and `pandas.read_json()`."
        ),
        path_helper_cell(),
        nbf.v4.new_markdown_cell("## 1. Directory Inspection with `os.listdir()`"),
        nbf.v4.new_code_cell(
            """import os

files = sorted(os.listdir(DATA_DIR))
print("All files in DATA_DIR:", files)"""
        ),
        nbf.v4.new_markdown_cell("## 2. Reading Plain Text Safely with `open()`"),
        nbf.v4.new_code_cell(
            """with open(DATA_DIR / "student_cloud_notes.txt", "r", encoding="utf-8") as fh:
    lines = [line.strip() for line in fh]

print(f"Read {len(lines)} lines:")
for idx, line in enumerate(lines, start=1):
    print(f"  [{idx}] {line}")"""
        ),
        nbf.v4.new_markdown_cell("## 3. Loading CSV & JSON via `pd.read_csv()` and `pd.read_json()`"),
        nbf.v4.new_code_cell(
            """import pandas as pd

df_csv = pd.read_csv(DATA_DIR / "cloud_storage_inventory.csv")
df_json = pd.read_json(DATA_DIR / "cloud_ml_jobs.json")

print("CSV shape:", df_csv.shape)
print("JSON shape:", df_json.shape)
df_json[["job_id", "workload", "provider", "status"]].head()"""
        ),
        nbf.v4.new_markdown_cell(
            "## 4. Student Practice Activity\n"
            "Pass `usecols=['dataset_id', 'cloud_provider', 'size_mb']` and `nrows=5` to `pd.read_csv()` and verify the resulting DataFrame shape."
        ),
    ]
    nbf.write(make_nb(cells), OUT_DIR / "04_Practical_File_Access_and_Pandas_Functions.ipynb")


if __name__ == "__main__":
    build_nb01()
    build_nb02()
    build_nb03()
    build_nb04()
    print("Generated 4 Unit 1 notebooks in", OUT_DIR)
