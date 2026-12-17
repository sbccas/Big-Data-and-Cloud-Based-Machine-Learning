"""P23: Reading Large CSV Files in Chunks with pandas.read_csv(..., chunksize=...).

Recommended Unit 3 practical aligned with subtopics 3.1.3 & 3.4.1.
Note: Pandas chunked streaming lowers single-machine RAM usage; it is NOT distributed cluster compute.
"""

from __future__ import annotations

import tempfile
from pathlib import Path
import numpy as np
import pandas as pd

FEATURE_COLUMNS = ["sepal_length_cm", "sepal_width_cm", "petal_length_cm", "petal_width_cm"]


def stream_csv_chunks(csv_path: str | Path, chunksize: int = 250) -> dict[str, object]:
    if chunksize <= 0:
        raise ValueError("chunksize must be positive.")
    chunk_rows: list[int] = []
    peak_chunk_bytes = 0
    for chunk in pd.read_csv(csv_path, chunksize=chunksize):
        chunk_rows.append(int(len(chunk)))
        peak_chunk_bytes = max(peak_chunk_bytes, int(chunk.memory_usage(deep=True).sum()))
    return {
        "chunks": len(chunk_rows),
        "rows_per_chunk": chunk_rows,
        "total_rows": sum(chunk_rows),
        "peak_chunk_bytes": peak_chunk_bytes,
    }


def main() -> None:
    for cand in [
        Path("datasets/iris_cloud_batch_1000.csv"),
        Path(__file__).resolve().parent / "datasets" / "iris_cloud_batch_1000.csv",
    ]:
        if cand.exists():
            res = stream_csv_chunks(cand, chunksize=250)
            print("=== P23: Chunked CSV Reading ===")
            print(res)
            return

    with tempfile.TemporaryDirectory(prefix="cloudml_p23_") as tmp:
        tmp_csv = Path(tmp) / "batch_1000.csv"
        rng = np.random.default_rng(42)
        pd.DataFrame(np.round(rng.uniform(0.3, 7.5, size=(1000, 4)), 2), columns=FEATURE_COLUMNS).to_csv(tmp_csv, index=False)
        res = stream_csv_chunks(tmp_csv, chunksize=250)
        print("=== P23: Chunked CSV Reading (Generated Local Fixture) ===")
        print(res)


if __name__ == "__main__":
    main()
