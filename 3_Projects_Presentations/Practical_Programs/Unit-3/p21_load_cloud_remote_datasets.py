"""P21: Loading Cloud and Remote Datasets with Reproducible Offline Fallback.

Recommended Unit 3 practical aligned with subtopics 3.1.1, 3.1.2 & 3.4.1.
Note: Google Drive OAuth (/content/drive) requires manual sign-in in Google Colab;
outside Colab this script resolves local datasets/ or embedded Iris samples safely.
"""

from __future__ import annotations

from pathlib import Path
import pandas as pd

DEFAULT_REL = "datasets/iris_batch_valid.csv"
COLAB_DRIVE_PATH = "/content/drive/MyDrive/Subject_603/datasets/iris_batch_valid.csv"
EMBEDDED_ROWS = [
    {"record_id": "REC-000001", "sepal_length_cm": 5.1, "sepal_width_cm": 3.5, "petal_length_cm": 1.4, "petal_width_cm": 0.2, "source_region": "offline-fallback"},
    {"record_id": "REC-000002", "sepal_length_cm": 6.0, "sepal_width_cm": 2.9, "petal_length_cm": 4.5, "petal_width_cm": 1.5, "source_region": "offline-fallback"},
    {"record_id": "REC-000003", "sepal_length_cm": 6.9, "sepal_width_cm": 3.1, "petal_length_cm": 5.4, "petal_width_cm": 2.1, "source_region": "offline-fallback"},
]


def load_cloud_or_local_dataset(csv_path: str | Path | None = None) -> tuple[pd.DataFrame, str]:
    """Load dataset from explicit path, mounted Colab Drive, local mirror, or embedded fallback."""
    if csv_path is not None:
        p = Path(csv_path)
        return pd.read_csv(p), f"explicit:{p}"

    drive_p = Path(COLAB_DRIVE_PATH)
    if drive_p.exists():
        return pd.read_csv(drive_p), f"colab_drive:{drive_p}"

    for cand in [
        Path(DEFAULT_REL),
        Path(__file__).resolve().parent / "datasets" / "iris_batch_valid.csv",
        Path(__file__).resolve().parent / "iris_batch_valid.csv",
        Path("iris_batch_valid.csv"),
    ]:
        if cand.exists():
            return pd.read_csv(cand), f"local_csv:{cand}"

    return pd.DataFrame(EMBEDDED_ROWS), "embedded_offline_fallback"


def main() -> None:
    df, origin = load_cloud_or_local_dataset()
    print("=== P21: Loading Cloud / Local Dataset ===")
    print(f"Resolved source: {origin}")
    print(f"Shape: {df.shape} | Columns: {list(df.columns)}")
    print(df.head(3).to_string(index=False))


if __name__ == "__main__":
    main()
