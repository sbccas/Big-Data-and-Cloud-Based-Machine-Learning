"""Deterministic dataset generator for Subject 603 Units 3 & 4 (CO4 & CO5).

Usage:
    python scripts/generate_batch_datasets.py --rows 1000
    python scripts/generate_batch_datasets.py --rows 10000 --out datasets/iris_batch_10k.csv --only-batch
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd

REPO_ROOT = Path(__file__).resolve().parent.parent
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from scripts.cloudml_ml import (  # noqa: E402
    DEFAULT_RANDOM_STATE,
    FEATURE_COLUMNS,
    MODEL_VERSION,
    predict_batch_dataframe,
    predict_with_probabilities,
    train_iris_pipeline,
)


def build_synthetic_iris_batch(rows: int = 1000, seed: int = DEFAULT_RANDOM_STATE) -> pd.DataFrame:
    """Create a configurable deterministic Iris-like tabular dataset for chunked inference."""
    if rows <= 0:
        raise ValueError("rows must be a positive integer.")

    rng = np.random.default_rng(seed)
    centers = np.array(
        [
            [5.0, 3.4, 1.5, 0.25],  # setosa-like
            [5.9, 2.8, 4.3, 1.35],  # versicolor-like
            [6.6, 3.0, 5.5, 2.05],  # virginica-like
        ]
    )
    spreads = np.array([0.32, 0.28, 0.42, 0.22])
    regions = ["west-drive-01", "cloud-bucket-a", "edge-ingest-b"]

    cluster_idx = rng.integers(0, 3, size=rows)
    noise = rng.normal(0.0, 1.0, size=(rows, 4)) * spreads
    features = np.round(np.clip(centers[cluster_idx] + noise, 0.2, 14.0), 2)

    df = pd.DataFrame(features, columns=FEATURE_COLUMNS)
    df.insert(0, "record_id", [f"REC-{i + 1:06d}" for i in range(rows)])
    df["source_region"] = [regions[int(c)] for c in cluster_idx]
    return df


def generate_all_unit3_unit4_datasets(
    datasets_dir: str | Path = "datasets",
    batch_rows: int = 1000,
) -> dict[str, Path]:
    """Generate deterministic Unit 3 & 4 datasets and expected API/batch reference fixtures."""
    out_dir = Path(datasets_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    # 1. Small clean batch dataset (30 rows)
    small_valid = build_synthetic_iris_batch(rows=30, seed=DEFAULT_RANDOM_STATE)
    valid_path = out_dir / "iris_batch_valid.csv"
    small_valid.to_csv(valid_path, index=False)

    # 2. Small dataset containing deliberate common validation errors (8 rows)
    error_rows = [
        {"record_id": "ERR-01", "sepal_length_cm": "5.1", "sepal_width_cm": "3.5", "petal_length_cm": "1.4", "petal_width_cm": "0.2", "case_note": "Valid baseline row"},
        {"record_id": "ERR-02", "sepal_length_cm": "6.0", "sepal_width_cm": "", "petal_length_cm": "4.5", "petal_width_cm": "1.5", "case_note": "Missing sepal_width_cm"},
        {"record_id": "ERR-03", "sepal_length_cm": "abc", "sepal_width_cm": "3.0", "petal_length_cm": "4.1", "petal_width_cm": "1.3", "case_note": "Non-numeric string value"},
        {"record_id": "ERR-04", "sepal_length_cm": "6.3", "sepal_width_cm": "-2.5", "petal_length_cm": "5.1", "petal_width_cm": "1.9", "case_note": "Negative measurement"},
        {"record_id": "ERR-05", "sepal_length_cm": "0.0", "sepal_width_cm": "3.1", "petal_length_cm": "1.5", "petal_width_cm": "0.2", "case_note": "Zero measurement boundary"},
        {"record_id": "ERR-06", "sepal_length_cm": "5.8", "sepal_width_cm": "2.9", "petal_length_cm": "inf", "petal_width_cm": "1.4", "case_note": "Infinite float literal"},
        {"record_id": "ERR-07", "sepal_length_cm": "5.1", "sepal_width_cm": "3.5", "petal_length_cm": "1.4", "petal_width_cm": "0.2", "case_note": "Duplicate features matching ERR-01"},
        {"record_id": "ERR-08", "sepal_length_cm": "6.9", "sepal_width_cm": "3.1", "petal_length_cm": "5.4", "petal_width_cm": "2.1", "case_note": "Valid trailing row"},
    ]
    errors_path = out_dir / "iris_batch_with_errors.csv"
    pd.DataFrame(error_rows).to_csv(errors_path, index=False)

    # 3. Configurable classroom batch CSV (default 1,000 rows)
    large_df = build_synthetic_iris_batch(rows=batch_rows, seed=DEFAULT_RANDOM_STATE + 7)
    large_path = out_dir / f"iris_cloud_batch_{batch_rows}.csv"
    large_df.to_csv(large_path, index=False)

    # 4. Unit 4 API sample JSON payloads + verified responses from actual fitted pipeline
    trained = train_iris_pipeline(random_state=DEFAULT_RANDOM_STATE, test_size=0.2)
    pipeline = trained["pipeline"]

    single_req = {
        "sepal_length_cm": 5.1,
        "sepal_width_cm": 3.5,
        "petal_length_cm": 1.4,
        "petal_width_cm": 0.2,
    }
    single_req_path = out_dir / "iris_api_sample_request.json"
    single_req_path.write_text(json.dumps(single_req, indent=2) + "\n", encoding="utf-8")

    batch_req = {
        "records": [
            {"sepal_length_cm": 5.1, "sepal_width_cm": 3.5, "petal_length_cm": 1.4, "petal_width_cm": 0.2},
            {"sepal_length_cm": 6.0, "sepal_width_cm": 2.9, "petal_length_cm": 4.5, "petal_width_cm": 1.5},
            {"sepal_length_cm": 6.2, "sepal_width_cm": 2.8, "petal_length_cm": 4.8, "petal_width_cm": 1.8},
        ]
    }
    batch_req_path = out_dir / "iris_api_batch_request.json"
    batch_req_path.write_text(json.dumps(batch_req, indent=2) + "\n", encoding="utf-8")

    single_pred = predict_with_probabilities(pipeline, pd.DataFrame([single_req]))[0]
    batch_preds = predict_with_probabilities(pipeline, pd.DataFrame(batch_req["records"]))
    expected_responses = {
        "modelVersion": MODEL_VERSION,
        "singleResponse": {
            "predicted_class": single_pred["predictedClass"],
            "probabilities": single_pred["probabilities"],
            "model_version": MODEL_VERSION,
        },
        "batchResponses": [
            {
                "index": idx,
                "predicted_class": item["predictedClass"],
                "probabilities": item["probabilities"],
            }
            for idx, item in enumerate(batch_preds)
        ],
    }
    resp_path = out_dir / "iris_api_expected_responses.json"
    resp_path.write_text(json.dumps(expected_responses, indent=2) + "\n", encoding="utf-8")

    # 5. Expected batch CSV predictions from actual fitted pipeline
    batch_pred_df = predict_batch_dataframe(pipeline, small_valid)
    batch_pred_path = out_dir / "iris_batch_expected_predictions.csv"
    batch_pred_df.to_csv(batch_pred_path, index=False)

    return {
        "valid_csv": valid_path,
        "errors_csv": errors_path,
        "batch_csv": large_path,
        "expected_predictions_csv": batch_pred_path,
        "single_request": single_req_path,
        "batch_request": batch_req_path,
        "expected_responses": resp_path,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Generate deterministic Subject 603 Unit 3 & 4 datasets.")
    parser.add_argument("--rows", type=int, default=1000, help="Row count for synthetic batch dataset (1000/10000/100000).")
    parser.add_argument("--out", help="Optional custom output path when using --only-batch.")
    parser.add_argument("--only-batch", action="store_true", help="Write only the configurable synthetic batch CSV.")
    args = parser.parse_args()

    if args.only_batch:
        df = build_synthetic_iris_batch(rows=args.rows)
        out = Path(args.out or f"datasets/iris_cloud_batch_{args.rows}.csv")
        out.parent.mkdir(parents=True, exist_ok=True)
        df.to_csv(out, index=False)
        print(f"Generated {len(df)} synthetic rows at {out}")
        return

    outputs = generate_all_unit3_unit4_datasets(batch_rows=args.rows)
    for k, p in outputs.items():
        print(f"  {k}: {p} ({p.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
