"""Mini Project 1 — Standalone CLI Inference Script (predict_cli.py).

Security Warning:
    Only pass trusted model artifacts generated locally by train_model.py.
"""

from __future__ import annotations

import argparse
import pickle
from pathlib import Path

import joblib
import numpy as np
import pandas as pd

FEATURE_COLUMNS = [
    "sepal_length_cm",
    "sepal_width_cm",
    "petal_length_cm",
    "petal_width_cm",
]


def load_trusted_artifact(model_path: str | Path, serializer: str = "auto"):
    """Load trusted Joblib or Pickle model artifact."""
    path = Path(model_path)
    if not path.exists():
        raise FileNotFoundError(f"Model artifact not found: {path}")

    kind = serializer
    if kind == "auto":
        kind = "pickle" if path.suffix.lower() == ".pkl" else "joblib"

    if kind == "pickle":
        with open(path, "rb") as fh:
            return pickle.load(fh)  # noqa: S301 — trusted local artifact only
    return joblib.load(path)


def validate_features(df: pd.DataFrame) -> pd.DataFrame:
    """Ensure required columns exist in exact order with strictly positive finite numbers."""
    missing = [c for c in FEATURE_COLUMNS if c not in df.columns]
    if missing:
        raise ValueError(f"Missing required feature column(s): {missing}")

    ordered = df[FEATURE_COLUMNS].copy()
    for col in FEATURE_COLUMNS:
        ordered[col] = pd.to_numeric(ordered[col], errors="raise")

    arr = ordered.to_numpy(dtype=float)
    if not np.isfinite(arr).all():
        raise ValueError("Input features contain NaN or infinite values.")
    if (arr <= 0).any():
        raise ValueError("Iris measurements must be strictly positive (> 0 cm).")
    return ordered


def predict_records(
    model_path: str | Path,
    input_df: pd.DataFrame,
    serializer: str = "auto",
) -> list[dict[str, object]]:
    """Validate input_df and return predictions + probabilities mapped to model.classes_."""
    model = load_trusted_artifact(model_path, serializer=serializer)
    validated = validate_features(input_df)
    preds = model.predict(validated)
    probs = model.predict_proba(validated)
    classes = [str(c) for c in model.classes_]

    outputs: list[dict[str, object]] = []
    for idx in range(len(validated)):
        prob_map = {
            cls_name: round(float(probs[idx, col_idx]), 4)
            for col_idx, cls_name in enumerate(classes)
        }
        outputs.append(
            {
                "row": idx,
                "features": [float(v) for v in validated.iloc[idx].tolist()],
                "predicted_species": str(preds[idx]),
                "probabilities": prob_map,
            }
        )
    return outputs


def main() -> None:
    parser = argparse.ArgumentParser(description="Run Iris predictions using a trusted deployed model.")
    parser.add_argument("--model", required=True, help="Path to trusted .joblib or .pkl artifact")
    parser.add_argument(
        "--serializer",
        choices=["auto", "joblib", "pickle"],
        default="auto",
        help="Artifact serializer format",
    )
    parser.add_argument("--csv", help="Path to CSV containing the 4 Iris feature columns")
    parser.add_argument(
        "--features",
        nargs=4,
        type=float,
        metavar=("SEPAL_LEN", "SEPAL_WID", "PETAL_LEN", "PETAL_WID"),
        help="Four numeric Iris measurements in cm",
    )
    args = parser.parse_args()

    if args.csv:
        df = pd.read_csv(args.csv)
    elif args.features:
        df = pd.DataFrame([args.features], columns=FEATURE_COLUMNS)
    else:
        raise SystemExit("Provide either --csv <file> or --features <4 numbers>.")

    results = predict_records(args.model, df, serializer=args.serializer)
    for r in results:
        print(
            f"[predict_cli] Sample {r['row']} ({', '.join(map(str, r['features']))}) "
            f"-> {r['predicted_species']} | {r['probabilities']}"
        )


if __name__ == "__main__":
    main()
