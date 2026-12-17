"""Generate deterministic synthetic Iris-domain batch CSV data for Mini Project 2."""

from __future__ import annotations

import argparse
from pathlib import Path
import numpy as np
import pandas as pd

FEATURE_COLUMNS = ["sepal_length_cm", "sepal_width_cm", "petal_length_cm", "petal_width_cm"]


def generate_batch_csv(rows: int = 1000, seed: int = 49, out_path: str | Path = "sample_batch_1000.csv") -> Path:
    if rows <= 0:
        raise ValueError("rows must be > 0")
    rng = np.random.default_rng(seed)
    centers = np.array([[5.0, 3.4, 1.5, 0.25], [5.9, 2.8, 4.3, 1.35], [6.6, 3.0, 5.5, 2.05]])
    spreads = np.array([0.32, 0.28, 0.42, 0.22])
    idx = rng.integers(0, 3, size=rows)
    arr = np.round(np.clip(centers[idx] + rng.normal(0.0, 1.0, size=(rows, 4)) * spreads, 0.2, 14.0), 2)
    df = pd.DataFrame(arr, columns=FEATURE_COLUMNS)
    df.insert(0, "record_id", [f"REC-{i + 1:06d}" for i in range(rows)])
    df["source_region"] = [["west-drive-01", "cloud-bucket-a", "edge-ingest-b"][int(c)] for c in idx]
    dest = Path(out_path)
    dest.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(dest, index=False)
    return dest


def main() -> None:
    parser = argparse.ArgumentParser(description="Generate configurable batch CSV.")
    parser.add_argument("--rows", type=int, default=1000)
    parser.add_argument("--out", default="sample_batch_1000.csv")
    args = parser.parse_args()
    out = generate_batch_csv(rows=args.rows, out_path=args.out)
    print(f"[MP02 data] Wrote {args.rows} rows to {out}")


if __name__ == "__main__":
    main()
