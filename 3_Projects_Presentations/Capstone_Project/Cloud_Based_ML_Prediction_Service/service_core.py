"""Shared standalone core module for the Subject 603 Flagship Capstone Service."""

from __future__ import annotations

import json
import math
import os
import pickle
import platform
import tempfile
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
import sklearn
from sklearn.datasets import load_iris
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

FEATURE_COLUMNS = ["sepal_length_cm", "sepal_width_cm", "petal_length_cm", "petal_width_cm"]
SPECIES_NAMES = ["setosa", "versicolor", "virginica"]
MODEL_VERSION = "iris-logreg-v1.0.0"
MAX_BATCH_RECORDS = 100


class CapstoneValidationError(Exception):
    def __init__(self, status_code: int, error_code: str, message: str, details: Any = None) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.error_code = error_code
        self.message = message
        self.details = details


def resolve_cloud_or_local_csv(preferred_path: str | Path) -> tuple[Path, str]:
    """Check Colab Drive mirror or local path safely without requiring credentials."""
    pref = Path(preferred_path)
    drive_mirror = Path("/content/drive/MyDrive/Subject_603") / pref.name
    if drive_mirror.exists():
        return drive_mirror, "colab_drive"
    if pref.exists():
        return pref, "local_path"
    sibling = Path(__file__).resolve().parent / pref.name
    if sibling.exists():
        return sibling, "package_dir"
    raise FileNotFoundError(f"Dataset not found at '{pref}' or package directory.")


def train_and_persist_models(output_dir: str | Path = "artifacts") -> dict[str, Any]:
    out_dir = Path(output_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    iris = load_iris()
    X = pd.DataFrame(iris.data, columns=FEATURE_COLUMNS)
    y = pd.Series([SPECIES_NAMES[i] for i in iris.target])
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, stratify=y, random_state=42)

    pipe = Pipeline([("scaler", StandardScaler()), ("classifier", LogisticRegression(max_iter=500, random_state=42))])
    pipe.fit(X_train, y_train)
    acc = round(float(accuracy_score(y_test, pipe.predict(X_test))), 4)

    pkl_path = out_dir / "iris_pipeline.pkl"
    with open(pkl_path, "wb") as fh:
        pickle.dump(pipe, fh, protocol=pickle.HIGHEST_PROTOCOL)

    jbl_path = out_dir / "iris_pipeline.joblib"
    joblib.dump(pipe, jbl_path, compress=3)

    metadata = {
        "modelVersion": MODEL_VERSION,
        "modelType": "Pipeline(StandardScaler + LogisticRegression)",
        "featureNames": FEATURE_COLUMNS,
        "classLabels": [str(c) for c in pipe.classes_],
        "randomState": 42,
        "testAccuracy": acc,
        "softwareVersions": {
            "python": platform.python_version(),
            "scikit_learn": sklearn.__version__,
            "pandas": pd.__version__,
            "numpy": np.__version__,
            "joblib": joblib.__version__,
        },
    }
    meta_path = out_dir / "model_metadata.json"
    meta_path.write_text(json.dumps(metadata, indent=2) + "\n", encoding="utf-8")

    return {"pickle_path": str(pkl_path), "joblib_path": str(jbl_path), "metadata_path": str(meta_path), "metadata": metadata}


def load_trusted_model(model_path: str | Path, serializer: str = "auto") -> Any:
    path = Path(model_path)
    if not path.exists():
        raise FileNotFoundError(f"Trusted model file not found: {path}")
    fmt = path.suffix.lower().lstrip(".") if serializer == "auto" else serializer
    if fmt in {"pkl", "pickle"}:
        with open(path, "rb") as fh:
            return pickle.load(fh)  # noqa: S301
    if fmt == "joblib":
        return joblib.load(path)
    raise ValueError(f"Unsupported serializer '{serializer}'.")


def load_validated_api_model(
    model_path: str | Path | None = None,
    model_obj: Any = None,
    metadata_path: str | Path | None = None,
) -> tuple[Any | None, str | None]:
    """Validate companion model_metadata.json and estimator compatibility for HTTP serving."""
    candidate = model_obj
    meta_file = Path(metadata_path) if metadata_path is not None else None

    if candidate is None and model_path is not None:
        p = Path(model_path)
        if not p.exists():
            return None, "Model artifact not loaded."
        if meta_file is None:
            sibling = p.parent / "model_metadata.json"
            if sibling.exists():
                meta_file = sibling
        try:
            candidate = load_trusted_model(p)
        except Exception:
            return None, "Failed to load model artifact."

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
        return None, "Incompatible model estimator: predict() and predict_proba() required."
    classes = [str(c) for c in getattr(candidate, "classes_", [])]
    if classes != SPECIES_NAMES:
        return None, "Incompatible model classes_ relative to API contract."
    return candidate, None


def validate_dataframe_features(df: pd.DataFrame) -> pd.DataFrame:
    missing = [c for c in FEATURE_COLUMNS if c not in df.columns]
    if missing:
        raise ValueError(f"Missing required column(s): {missing}")
    ordered = df[FEATURE_COLUMNS].copy()
    for col in FEATURE_COLUMNS:
        ordered[col] = pd.to_numeric(ordered[col], errors="raise")
    arr = ordered.to_numpy(dtype=float)
    if not np.isfinite(arr).all():
        raise ValueError("Dataset contains NaN or non-finite values.")
    if (arr <= 0.0).any() or (arr > 15.0).any():
        raise ValueError("Features must satisfy 0 < x <= 15 cm.")
    return ordered


def score_dataframe(model: Any, df: pd.DataFrame) -> pd.DataFrame:
    validated = validate_dataframe_features(df)
    out = df.copy()
    for col in FEATURE_COLUMNS:
        out[col] = validated[col]
    preds = model.predict(validated)
    probs = model.predict_proba(validated)
    classes = [str(c) for c in model.classes_]
    out["predicted_species"] = [str(p) for p in preds]
    for idx, cls_name in enumerate(classes):
        out[f"prob_{cls_name}"] = probs[:, idx].astype(float)
    out["confidence"] = np.max(probs, axis=1).astype(float)
    out["model_version"] = MODEL_VERSION
    return out


def run_atomic_chunked_batch(
    model: Any,
    input_csv: str | Path,
    output_csv: str | Path,
    chunksize: int = 10,
    overwrite: bool = False,
) -> dict[str, Any]:
    if chunksize <= 0:
        raise ValueError("chunksize must be positive.")
    in_path, origin = resolve_cloud_or_local_csv(input_csv)
    out_path = Path(output_csv)
    if out_path.exists() and not overwrite:
        raise FileExistsError(f"Output exists (use --overwrite): {out_path}")

    out_path.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp_name = tempfile.mkstemp(prefix=".cap_", suffix=".csv", dir=out_path.parent)
    os.close(fd)
    tmp_path = Path(tmp_name)

    chunks = 0
    rows = 0
    try:
        for idx, chunk in enumerate(pd.read_csv(in_path, chunksize=chunksize)):
            chunks += 1
            scored = score_dataframe(model, chunk)
            scored.to_csv(tmp_path, mode="w" if idx == 0 else "a", header=(idx == 0), index=False)
            rows += len(scored)
        if rows == 0:
            raise ValueError(f"CSV has 0 data rows: {in_path}")
        os.replace(tmp_path, out_path)
    finally:
        if tmp_path.exists():
            tmp_path.unlink(missing_ok=True)

    return {"source": origin, "chunks": chunks, "rows": rows, "output_csv": str(out_path)}


def validate_api_record(body: Any) -> dict[str, float]:
    if not isinstance(body, dict):
        raise CapstoneValidationError(400, "INVALID_JSON_OBJECT", "Body must be a JSON object.")
    extra = [k for k in body if k not in FEATURE_COLUMNS]
    if extra:
        raise CapstoneValidationError(400, "UNEXPECTED_FIELDS", "Unexpected field(s).", {"fields": extra})
    missing = [c for c in FEATURE_COLUMNS if c not in body]
    if missing:
        raise CapstoneValidationError(400, "MISSING_FIELDS", "Missing feature(s).", {"fields": missing})
    clean: dict[str, float] = {}
    for col in FEATURE_COLUMNS:
        val = body[col]
        if isinstance(val, bool) or not isinstance(val, (int, float)):
            raise CapstoneValidationError(400, "INVALID_FIELD_TYPE", f"'{col}' must be numeric (booleans rejected).", {"field": col})
        fval = float(val)
        if not math.isfinite(fval) or fval <= 0.0 or fval > 15.0:
            raise CapstoneValidationError(422, "OUT_OF_RANGE", f"'{col}' must lie in (0, 15] cm.", {"field": col})
        clean[col] = fval
    return clean


def validate_api_batch(body: Any, max_records: int = MAX_BATCH_RECORDS) -> list[dict[str, float]]:
    if not isinstance(body, dict) or not isinstance(body.get("records"), list):
        raise CapstoneValidationError(400, "INVALID_BATCH_SCHEMA", "Expected JSON object with 'records' array.")
    recs = body["records"]
    if len(recs) == 0:
        raise CapstoneValidationError(400, "EMPTY_BATCH", "'records' array cannot be empty.")
    if len(recs) > max_records:
        raise CapstoneValidationError(422, "BATCH_LIMIT_EXCEEDED", f"Maximum {max_records} records permitted.", {"count": len(recs), "limit": max_records})
    out: list[dict[str, float]] = []
    for idx, rec in enumerate(recs):
        try:
            out.append(validate_api_record(rec))
        except CapstoneValidationError as exc:
            raise CapstoneValidationError(exc.status_code, exc.error_code, f"Record {idx}: {exc.message}", {"index": idx, **(exc.details or {})}) from exc
    return out


def score_api_records(model: Any, records: list[dict[str, float]]) -> list[dict[str, Any]]:
    scored = score_dataframe(model, pd.DataFrame(records, columns=FEATURE_COLUMNS))
    classes = [str(c) for c in model.classes_]
    items: list[dict[str, Any]] = []
    for idx, row in scored.iterrows():
        items.append(
            {
                "index": int(idx),
                "predicted_class": str(row["predicted_species"]),
                "probabilities": {c: float(row[f"prob_{c}"]) for c in classes},
                "model_version": MODEL_VERSION,
            }
        )
    return items
