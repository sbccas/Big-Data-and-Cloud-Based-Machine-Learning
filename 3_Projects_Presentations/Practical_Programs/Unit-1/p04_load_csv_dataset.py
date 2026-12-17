"""P04: Loading a CSV Dataset with pandas.read_csv().

Recommended Unit 1 practical aligned with subtopic 1.4.3.
"""

from __future__ import annotations

from pathlib import Path
import pandas as pd


def summarize_cloud_inventory(
    filepath: str | Path = "datasets/cloud_storage_inventory.csv",
) -> tuple[tuple[int, int], pd.DataFrame]:
    """Load CSV inventory and aggregate total size_mb and row_count by provider."""
    df = pd.read_csv(filepath)
    summary = (
        df.groupby("cloud_provider", as_index=False)[["size_mb", "row_count"]]
        .sum()
        .sort_values("size_mb", ascending=False)
    )
    return df.shape, summary


def main() -> None:
    shape, summary = summarize_cloud_inventory()
    print("=== P04: Loading CSV via pandas.read_csv() ===")
    print(f"Loaded shape: {shape}")
    print(summary.to_string(index=False))


if __name__ == "__main__":
    main()
