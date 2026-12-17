"""P05: Loading a JSON Dataset with pandas.read_json().

Recommended Unit 1 practical aligned with subtopic 1.4.3.
"""

from __future__ import annotations

from io import StringIO
from pathlib import Path
import pandas as pd


def load_cloud_jobs(
    filepath: str | Path = "datasets/cloud_ml_jobs.json",
) -> tuple[tuple[int, int], pd.DataFrame]:
    """Load JSON array file via pd.read_json() and filter completed jobs."""
    df = pd.read_json(filepath)
    completed = df[df["status"] == "completed"]
    return df.shape, completed


def parse_ndjson_demo() -> pd.DataFrame:
    """Demonstrate lines=True for newline-delimited JSON cloud logs."""
    ndjson_sample = (
        '{"event":"mount","ok":true}\n'
        '{"event":"read_csv","ok":true}\n'
    )
    return pd.read_json(StringIO(ndjson_sample), lines=True)


def main() -> None:
    shape, completed = load_cloud_jobs()
    ndjson_df = parse_ndjson_demo()
    print("=== P05: Loading JSON via pandas.read_json() ===")
    print(f"Total JSON shape: {shape} | Completed jobs: {len(completed)}")
    print(completed[["job_id", "provider", "compute_tier"]].to_string(index=False))
    print(f"NDJSON sample rows: {len(ndjson_df)}")


if __name__ == "__main__":
    main()
