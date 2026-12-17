"""Capstone Stage 2 & 3: Train Iris Pipeline and persist trusted Pickle + Joblib artifacts."""

from __future__ import annotations

import argparse
from service_core import train_and_persist_models


def main() -> None:
    parser = argparse.ArgumentParser(description="Train Capstone ML pipeline and export .pkl & .joblib artifacts.")
    parser.add_argument("--output-dir", default="artifacts")
    args = parser.parse_args()
    res = train_and_persist_models(args.output_dir)
    meta = res["metadata"]
    print(f"[Capstone train] Saved {res['joblib_path']} and {res['pickle_path']} | Accuracy={meta['testAccuracy']}")


if __name__ == "__main__":
    main()
