"""Capstone Stage 6: Python Requests client CLI for single and batch CSV predictions."""

from __future__ import annotations

import argparse
import json
from pathlib import Path
import pandas as pd
import requests

from service_core import FEATURE_COLUMNS, MAX_BATCH_RECORDS


def predict_single_via_api(base_url: str, features: list[float], timeout: float = 5.0) -> dict:
    if len(features) != 4:
        raise ValueError("Expected 4 numeric Iris measurements.")
    base = base_url.rstrip("/")
    requests.get(f"{base}/health", timeout=timeout).raise_for_status()
    payload = dict(zip(FEATURE_COLUMNS, [float(v) for v in features], strict=True))
    resp = requests.post(f"{base}/predict", json=payload, timeout=timeout)
    resp.raise_for_status()
    return resp.json()


def predict_csv_via_api(
    base_url: str,
    input_csv: str | Path,
    output_csv: str | Path,
    timeout: float = 10.0,
) -> pd.DataFrame:
    df = pd.read_csv(input_csv)
    if len(df) == 0:
        raise ValueError("Input CSV has 0 rows.")
    base = base_url.rstrip("/")
    requests.get(f"{base}/health", timeout=timeout).raise_for_status()

    all_preds: list[dict] = []
    for start in range(0, len(df), MAX_BATCH_RECORDS):
        slice_df = df.iloc[start : start + MAX_BATCH_RECORDS]
        records = [{col: float(row[col]) for col in FEATURE_COLUMNS} for _, row in slice_df.iterrows()]
        resp = requests.post(f"{base}/predict-batch", json={"records": records}, timeout=timeout)
        resp.raise_for_status()
        batch_data = resp.json()["predictions"]
        if len(batch_data) != len(records):
            raise RuntimeError("API batch prediction count mismatch.")
        all_preds.extend(batch_data)

    out_df = df.copy()
    out_df["predicted_species"] = [p["predicted_class"] for p in all_preds]
    classes = list(all_preds[0]["probabilities"].keys())
    for c in classes:
        out_df[f"prob_{c}"] = [p["probabilities"][c] for p in all_preds]
    out_df["model_version"] = [p["model_version"] for p in all_preds]
    Path(output_csv).parent.mkdir(parents=True, exist_ok=True)
    out_df.to_csv(output_csv, index=False)
    return out_df


def main() -> None:
    parser = argparse.ArgumentParser(description="Capstone Python Requests API Client.")
    parser.add_argument("--url", default="http://127.0.0.1:5050")
    parser.add_argument("--features", nargs=4, type=float, metavar=("SL", "SW", "PL", "PW"))
    parser.add_argument("--csv", help="Input CSV for batch API scoring")
    parser.add_argument("--out", default="api_predictions.csv", help="Output CSV path when using --csv")
    args = parser.parse_args()

    if args.features:
        print(json.dumps(predict_single_via_api(args.url, args.features), indent=2))
    elif args.csv:
        scored = predict_csv_via_api(args.url, args.csv, args.out)
        print(f"[Capstone client] Scored {len(scored)} row(s) via API -> {args.out}")
    else:
        raise SystemExit("Provide --features <4 numbers> or --csv <file>.")


if __name__ == "__main__":
    main()
