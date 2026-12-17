"""P10: Loading and Managing Datasets Stored in Google Drive / Cloud Workspace.

Recommended Unit 1 practical aligned with subtopics 1.3.3, 1.4.1, 1.4.2 & 1.4.3.
Demonstrates separating raw/ and processed/ directories cleanly.
"""

from __future__ import annotations

import os
import tempfile
from pathlib import Path
import pandas as pd


def organize_and_filter_public_datasets(
    raw_dir: str | Path = "datasets",
    output_base_dir: str | Path | None = None,
) -> dict[str, object]:
    """Load cloud inventory from raw_dir and write public datasets into processed/."""
    raw_files = sorted(os.listdir(raw_dir))
    csv_path = os.path.join(str(raw_dir), "cloud_storage_inventory.csv")
    df = pd.read_csv(csv_path)
    public_df = df[df["public_access"] == True]  # noqa: E712

    target_root = (
        Path(output_base_dir)
        if output_base_dir is not None
        else Path(tempfile.mkdtemp(prefix="cloudml_drive_sim_"))
    )
    processed_dir = target_root / "processed"
    os.makedirs(processed_dir, exist_ok=True)
    out_file = processed_dir / "public_cloud_datasets.csv"
    public_df.to_csv(out_file, index=False)

    return {
        "raw_file_count": len(raw_files),
        "public_rows_saved": len(public_df),
        "output_path": str(out_file),
    }


def main() -> None:
    result = organize_and_filter_public_datasets()
    print("=== P10: Managing Raw & Processed Cloud Datasets ===")
    print(f"Raw files inspected: {result['raw_file_count']}")
    print(f"Public datasets saved: {result['public_rows_saved']} rows -> {result['output_path']}")


if __name__ == "__main__":
    main()
