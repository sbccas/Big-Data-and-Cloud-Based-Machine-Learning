"""P08: Processing a Large CSV Dataset in Chunks.

Recommended Unit 1 practical aligned with subtopics 1.2.2 & 1.4.3.
"""

from __future__ import annotations

from pathlib import Path
import pandas as pd


def aggregate_telemetry_in_chunks(
    filepath: str | Path = "datasets/sensor_telemetry_large_sample.csv",
    chunksize: int = 100,
) -> dict[str, float | int]:
    """Stream CSV in bounded chunks and compute row count, mean CPU %, and max latency."""
    total_rows = 0
    chunk_count = 0
    cpu_sum = 0.0
    max_latency = 0.0

    for chunk in pd.read_csv(filepath, chunksize=chunksize):
        chunk_count += 1
        total_rows += len(chunk)
        cpu_sum += float(chunk["cpu_pct"].sum())
        chunk_max = float(chunk["latency_ms"].max())
        if chunk_max > max_latency:
            max_latency = chunk_max

    mean_cpu = round(cpu_sum / total_rows, 2) if total_rows else 0.0
    return {
        "chunk_count": chunk_count,
        "total_rows": total_rows,
        "mean_cpu_pct": mean_cpu,
        "max_latency_ms": round(max_latency, 1),
    }


def main() -> None:
    stats = aggregate_telemetry_in_chunks()
    print("=== P08: Chunked Dataset Processing ===")
    print(
        f"Chunks: {stats['chunk_count']} | Total rows: {stats['total_rows']} | "
        f"Mean CPU: {stats['mean_cpu_pct']}% | Max Latency: {stats['max_latency_ms']} ms"
    )


if __name__ == "__main__":
    main()
