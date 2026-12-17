"""P07: Exploring Dataset Structure and File Metadata.

Recommended Unit 1 practical aligned with subtopics 1.2.2, 1.4.2 & 1.4.3.
"""

from __future__ import annotations

import os
from pathlib import Path
import pandas as pd


def inspect_dataset_metadata(
    filepath: str | Path = "datasets/cloud_storage_inventory.csv",
) -> dict[str, object]:
    """Return disk size, row/col counts, deep memory usage, and null totals."""
    file_bytes = os.path.getsize(filepath)
    df = pd.read_csv(filepath)
    ram_bytes = int(df.memory_usage(deep=True).sum())
    return {
        "file_bytes": file_bytes,
        "rows": int(df.shape[0]),
        "columns": int(df.shape[1]),
        "ram_bytes": ram_bytes,
        "null_total": int(df.isna().sum().sum()),
        "dtypes": {col: str(dtype) for col, dtype in df.dtypes.items()},
    }


def main() -> None:
    meta = inspect_dataset_metadata()
    print("=== P07: Dataset Structure & File Metadata ===")
    print(f"Disk size: {meta['file_bytes']} bytes | DataFrame RAM: {meta['ram_bytes']} bytes")
    print(f"Rows: {meta['rows']} | Columns: {meta['columns']} | Missing cells: {meta['null_total']}")
    print("Column dtypes:", meta["dtypes"])


if __name__ == "__main__":
    main()
