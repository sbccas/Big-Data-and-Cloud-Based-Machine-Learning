"""P24: Data Cleaning & Schema Validation Before Model Inference.

Recommended Unit 3 practical aligned with subtopics 3.2.1, 3.2.3 & 3.4.1.
"""

from __future__ import annotations

import math
from pathlib import Path
import pandas as pd

FEATURE_COLUMNS = ["sepal_length_cm", "sepal_width_cm", "petal_length_cm", "petal_width_cm"]
FALLBACK_ERROR_ROWS = [
    {"record_id": "ERR-01", "sepal_length_cm": "5.1", "sepal_width_cm": "3.5", "petal_length_cm": "1.4", "petal_width_cm": "0.2"},
    {"record_id": "ERR-02", "sepal_length_cm": "6.0", "sepal_width_cm": "", "petal_length_cm": "4.5", "petal_width_cm": "1.5"},
    {"record_id": "ERR-03", "sepal_length_cm": "abc", "sepal_width_cm": "3.0", "petal_length_cm": "4.1", "petal_width_cm": "1.3"},
    {"record_id": "ERR-04", "sepal_length_cm": "6.3", "sepal_width_cm": "-2.5", "petal_length_cm": "5.1", "petal_width_cm": "1.9"},
    {"record_id": "ERR-05", "sepal_length_cm": "5.1", "sepal_width_cm": "3.5", "petal_length_cm": "1.4", "petal_width_cm": "0.2"},
    {"record_id": "ERR-06", "sepal_length_cm": "6.9", "sepal_width_cm": "3.1", "petal_length_cm": "5.4", "petal_width_cm": "2.1"},
]


def clean_batch_records(df: pd.DataFrame) -> tuple[pd.DataFrame, list[dict[str, object]], int]:
    """Validate missing columns, types, finite bounds (0, 15], and count duplicates."""
    missing = [c for c in FEATURE_COLUMNS if c not in df.columns]
    if missing:
        raise ValueError(f"Missing required column(s): {missing}")

    dup_count = int(df.duplicated(subset=FEATURE_COLUMNS).sum())
    deduped = df.drop_duplicates(subset=FEATURE_COLUMNS, keep="first").copy()

    valid_idx: list[int] = []
    rejected: list[dict[str, object]] = []
    parsed_cols: dict[str, list[float]] = {c: [] for c in FEATURE_COLUMNS}

    for idx, row in deduped.iterrows():
        errs: list[str] = []
        vals: dict[str, float] = {}
        for col in FEATURE_COLUMNS:
            try:
                num = float(row[col])
            except (TypeError, ValueError):
                errs.append(f"{col} non-numeric ({row[col]!r})")
                continue
            if not math.isfinite(num) or num <= 0.0 or num > 15.0:
                errs.append(f"{col} invalid ({num})")
            else:
                vals[col] = num
        if errs:
            rejected.append({"row": int(idx), "errors": errs})
        else:
            valid_idx.append(int(idx))
            for col in FEATURE_COLUMNS:
                parsed_cols[col].append(vals[col])

    clean_df = deduped.loc[valid_idx].copy()
    for col in FEATURE_COLUMNS:
        clean_df[col] = parsed_cols[col]
    return clean_df, rejected, dup_count


def load_error_fixture(csv_path: str | Path | None = None) -> pd.DataFrame:
    if csv_path is not None:
        return pd.read_csv(csv_path)
    for cand in [
        Path("datasets/iris_batch_with_errors.csv"),
        Path(__file__).resolve().parent / "datasets" / "iris_batch_with_errors.csv",
    ]:
        if cand.exists():
            return pd.read_csv(cand)
    return pd.DataFrame(FALLBACK_ERROR_ROWS)


def main() -> None:
    raw = load_error_fixture()
    clean_df, rejected, dups = clean_batch_records(raw)
    print("=== P24: Data Cleaning & Validation ===")
    print(f"Input rows: {len(raw)} | Duplicates dropped: {dups} | Valid: {len(clean_df)} | Rejected: {len(rejected)}")
    for item in rejected:
        print("  Rejected:", item)


if __name__ == "__main__":
    main()
