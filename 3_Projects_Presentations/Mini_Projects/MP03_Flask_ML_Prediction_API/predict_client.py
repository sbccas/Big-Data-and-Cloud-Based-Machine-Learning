"""Python Requests client for Mini Project 3 Flask Prediction API."""

from __future__ import annotations

import argparse
import json
from pathlib import Path
import requests


def query_single(base_url: str, payload: dict, timeout: float = 5.0) -> dict:
    base = base_url.rstrip("/")
    health = requests.get(f"{base}/health", timeout=timeout)
    health.raise_for_status()
    resp = requests.post(f"{base}/predict", json=payload, timeout=timeout)
    resp.raise_for_status()
    return resp.json()


def query_batch(base_url: str, batch_payload: dict, timeout: float = 5.0) -> dict:
    base = base_url.rstrip("/")
    health = requests.get(f"{base}/health", timeout=timeout)
    health.raise_for_status()
    resp = requests.post(f"{base}/predict-batch", json=batch_payload, timeout=timeout)
    resp.raise_for_status()
    return resp.json()


def main() -> None:
    parser = argparse.ArgumentParser(description="Query Mini Project 3 Flask ML API.")
    parser.add_argument("--url", default="http://127.0.0.1:5000")
    parser.add_argument("--json", help="Single JSON request file")
    parser.add_argument("--batch-json", help="Batch JSON request file")
    args = parser.parse_args()

    if args.json:
        payload = json.loads(Path(args.json).read_text(encoding="utf-8"))
        print(json.dumps(query_single(args.url, payload), indent=2))
    elif args.batch_json:
        payload = json.loads(Path(args.batch_json).read_text(encoding="utf-8"))
        print(json.dumps(query_batch(args.url, payload), indent=2))
    else:
        raise SystemExit("Specify --json <file> or --batch-json <file>.")


if __name__ == "__main__":
    main()
