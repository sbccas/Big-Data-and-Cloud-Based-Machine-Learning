"""P22: Inspecting and Managing Large Datasets in Memory.

Recommended Unit 3 practical aligned with subtopics 3.1.3 & 3.4.1.
"""

from __future__ import annotations

from pathlib import Path
import numpy as np
import pandas as pd

FEATURE_COLUMNS = ["sepal_length_cm", "sepal_width_cm", "petal_length_cm", "petal_width_cm"]


def build_or_load_large_sample(csv_path: str | Path | None = None) -> pd.DataFrame:
    if csv_path is not None:
        return pd.read_csv(csv_path)
    for cand in [
        Path("datasets/iris_cloud_batch_1000.csv"),
        Path(__file__).resolve().parent / "datasets" / "iris_cloud_batch_1000.csv",
        Path("iris_cloud_batch_1000.csv"),
    ]:
        if cand.exists():
            return pd.read_csv(cand)
    rng = np.random.default_rng(42)
    arr = np.round(rng.uniform(0.3, 7.5, size=(1000, 4)), 2)
    df = pd.DataFrame(arr, columns=FEATURE_COLUMNS)
    df.insert(0, "record_id", [f"REC-{i + 1:06d}" for i in range(1000)])
    df["source_region"] = "synthetic-local"
    return df


def inspect_memory_profile(df: pd.DataFrame) -> dict[str, object]:
    """Compare full memory vs. selecting only numeric inference columns (usecols / float32)."""
    full_bytes = int(df.memory_usage(deep=True).sum())
    numeric_only = df[FEATURE_COLUMNS]
    numeric_bytes = int(numeric_only.memory_usage(deep=True).sum())
    float32_bytes = int(numeric_only.astype("float32").memory_usage(deep=True).sum())
    return {
        "rows": int(len(df)),
        "columns": list(df.columns),
        "full_bytes": full_bytes,
        "numeric_float64_bytes": numeric_bytes,
        "numeric_float32_bytes": float32_bytes,
    }


def main() -> None:
    df = build_or_load_large_sample()
    profile = inspect_memory_profile(df)
    print("=== P22: Dataset Memory & Schema Inspection ===")
    print(f"Rows: {profile['rows']} | Columns: {len(profile['columns'])}")
    print(f"Full RAM footprint (bytes):         {profile['full_bytes']}")
    print(f"Features-only float64 RAM (bytes):  {profile['numeric_float64_bytes']}")
    print(f"Features-only float32 RAM (bytes):  {profile['numeric_float32_bytes']}")


if __name__ == "__main__":
    main()
