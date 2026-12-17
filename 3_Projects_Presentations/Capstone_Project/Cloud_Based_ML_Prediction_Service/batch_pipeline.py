"""Capstone Stage 4: Chunked batch inference CLI reusing trusted restored artifacts."""

from __future__ import annotations

import argparse
from service_core import load_trusted_model, run_atomic_chunked_batch


def main() -> None:
    parser = argparse.ArgumentParser(description="Run Capstone chunked CSV batch inference.")
    parser.add_argument("--model", required=True, help="Path to trusted .joblib or .pkl model artifact")
    parser.add_argument("--serializer", choices=["auto", "joblib", "pickle"], default="auto")
    parser.add_argument("--input", required=True, help="Input CSV path")
    parser.add_argument("--output", required=True, help="Output CSV path")
    parser.add_argument("--chunksize", type=int, default=10)
    parser.add_argument("--overwrite", action="store_true")
    args = parser.parse_args()

    model = load_trusted_model(args.model, serializer=args.serializer)
    summary = run_atomic_chunked_batch(model, args.input, args.output, chunksize=args.chunksize, overwrite=args.overwrite)
    print(f"[Capstone batch] Source={summary['source']} | Chunks={summary['chunks']} | Rows={summary['rows']} -> {summary['output_csv']}")


if __name__ == "__main__":
    main()
