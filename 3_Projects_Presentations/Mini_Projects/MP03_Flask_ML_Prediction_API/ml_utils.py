"""Validation, metadata, and inference helpers for Mini Project 3."""

from __future__ import annotations

import json
import math
from pathlib import Path
from typing import Any
import joblib
import pandas as pd

FEATURE_COLUMNS = ["sepal_length_cm", "sepal_width_cm", "petal_length_cm", "petal_width_cm"]
SPECIES_NAMES = ["setosa", "versicolor", "virginica"]
MODEL_VERSION = "iris-logreg-v1.0.0"
MAX_BATCH_SIZE = 100


class ApiValidationError(Exception):
    def __init__(self, status_code: int, error_code: str, message: str, details: Any = None) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.error_code = error_code
        self.message = message
        self.details = details


def load_validated_model(
    model_path: str | Path | None = None,
    model_obj: Any = None,
    metadata_path: str | Path | None = None,
) -> tuple[Any | None, str | None]:
    """Validate companion metadata and model estimator compatibility before serving."""
    candidate = model_obj
    meta_file = Path(metadata_path) if metadata_path is not None else None

    if candidate is None and model_path is not None:
        p = Path(model_path)
        if not p.exists():
            return None, "Model artifact not loaded."
        if meta_file is None:
            sibling_meta = p.parent / "model_metadata.json"
            if sibling_meta.exists():
                meta_file = sibling_meta
        try:
            # Load strictly trusted locally generated Pipeline artifacts (never untrusted uploads)
            candidate = joblib.load(p)
        except Exception:
            return None, "Failed to deserialize model artifact."

    if meta_file is not None and meta_file.exists():
        try:
            meta = json.loads(meta_file.read_text(encoding="utf-8"))
        except Exception:
            return None, "Invalid model metadata JSON."
        if not isinstance(meta, dict):
            return None, "Model metadata must be a JSON object."
        feat_key = "featureNames" if "featureNames" in meta else "features"
        if feat_key in meta and meta[feat_key] != FEATURE_COLUMNS:
            return None, "Incompatible model feature schema in metadata."
        cls_key = "classLabels" if "classLabels" in meta else "classes"
        if cls_key in meta and meta[cls_key] != SPECIES_NAMES:
            return None, "Incompatible class labels in metadata."
        if "modelVersion" in meta and (not isinstance(meta["modelVersion"], str) or not meta["modelVersion"].strip()):
            return None, "Invalid modelVersion in metadata."

    if candidate is None:
        return None, "Model artifact not loaded."
    if not hasattr(candidate, "predict") or not hasattr(candidate, "predict_proba"):
        return None, "Incompatible model estimator: predict() and predict_proba() are required."
    classes = [str(c) for c in getattr(candidate, "classes_", [])]
    if classes != SPECIES_NAMES:
        return None, "Incompatible model classes_ relative to documented API contract."
    return candidate, None


def validate_single_record(body: Any) -> dict[str, float]:
    if not isinstance(body, dict):
        raise ApiValidationError(400, "INVALID_JSON_OBJECT", "Request body must be a JSON object.")
    unexpected = [k for k in body if k not in FEATURE_COLUMNS]
    if unexpected:
        raise ApiValidationError(400, "UNEXPECTED_FIELDS", "Unexpected field(s) provided.", {"fields": unexpected})
    missing = [c for c in FEATURE_COLUMNS if c not in body]
    if missing:
        raise ApiValidationError(400, "MISSING_FIELDS", "Missing required Iris feature(s).", {"fields": missing})

    clean: dict[str, float] = {}
    for col in FEATURE_COLUMNS:
        val = body[col]
        if isinstance(val, bool) or not isinstance(val, (int, float)):
            raise ApiValidationError(400, "INVALID_FIELD_TYPE", f"Feature '{col}' must be numeric (booleans rejected).", {"field": col})
        fval = float(val)
        if not math.isfinite(fval) or fval <= 0.0 or fval > 15.0:
            raise ApiValidationError(422, "OUT_OF_RANGE", f"Feature '{col}' must be finite within (0, 15] cm.", {"field": col})
        clean[col] = fval
    return clean


def validate_batch_payload(body: Any, max_batch: int = MAX_BATCH_SIZE) -> list[dict[str, float]]:
    if not isinstance(body, dict) or "records" not in body:
        raise ApiValidationError(400, "INVALID_BATCH_SCHEMA", "Expected JSON object with key 'records'.")
    records = body["records"]
    if not isinstance(records, list):
        raise ApiValidationError(400, "INVALID_RECORDS_TYPE", "Field 'records' must be a list.")
    if len(records) == 0:
        raise ApiValidationError(400, "EMPTY_BATCH", "Field 'records' cannot be empty.")
    if len(records) > max_batch:
        raise ApiValidationError(422, "BATCH_LIMIT_EXCEEDED", f"Max {max_batch} records allowed per request.", {"count": len(records), "limit": max_batch})

    validated: list[dict[str, float]] = []
    for idx, rec in enumerate(records):
        try:
            validated.append(validate_single_record(rec))
        except ApiValidationError as exc:
            raise ApiValidationError(exc.status_code, exc.error_code, f"Record {idx}: {exc.message}", {"index": idx, **(exc.details or {})}) from exc
    return validated


def run_inference_records(model: Any, records: list[dict[str, float]]) -> list[dict[str, Any]]:
    df = pd.DataFrame(records, columns=FEATURE_COLUMNS)
    preds = model.predict(df)
    probs = model.predict_proba(df)
    classes = [str(c) for c in model.classes_]
    results: list[dict[str, Any]] = []
    for i in range(len(df)):
        results.append(
            {
                "index": i,
                "predicted_class": str(preds[i]),
                "probabilities": {classes[j]: float(probs[i, j]) for j in range(len(classes))},
                "model_version": MODEL_VERSION,
            }
        )
    return results
