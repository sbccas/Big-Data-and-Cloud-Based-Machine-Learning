"""Shared reproducible ML utilities for Subject 603 (Unit 2, Mini Project 1, and L06 parity).

Security Notice:
    Pickle and Joblib deserialize arbitrary Python objects and can execute arbitrary code
    when loading untrusted files. Only load artifacts generated locally by trusted code.
"""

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
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

FEATURE_COLUMNS: list[str] = [
    "sepal_length_cm",
    "sepal_width_cm",
    "petal_length_cm",
    "petal_width_cm",
]
SPECIES_LABELS: list[str] = ["setosa", "versicolor", "virginica"]
DEFAULT_RANDOM_STATE = 42
MODEL_VERSION = "iris-logreg-v1.0.0"


def load_iris_dataframe() -> tuple[pd.DataFrame, dict[str, Any]]:
    """Load Scikit-learn's Iris dataset with clean, unit-explicit feature names."""
    bunch = load_iris(as_frame=False)
    df = pd.DataFrame(bunch.data, columns=FEATURE_COLUMNS)
    df["species"] = [SPECIES_LABELS[idx] for idx in bunch.target]
    provenance = {
        "dataset": "UCI / Fisher Iris Dataset via sklearn.datasets.load_iris",
        "rows": int(len(df)),
        "features": list(FEATURE_COLUMNS),
        "classes": list(SPECIES_LABELS),
        "license": "Scikit-learn BSD-3-Clause bundled public benchmark dataset",
    }
    return df, provenance


def validate_feature_frame(
    df: pd.DataFrame,
    expected_features: list[str] | None = None,
) -> pd.DataFrame:
    """Validate required columns, exact order, numeric types, and finite values."""
    cols = expected_features or FEATURE_COLUMNS
    missing = [c for c in cols if c not in df.columns]
    if missing:
        raise ValueError(f"Missing required feature column(s): {missing}")

    ordered = df[cols].copy()
    for col in cols:
        ordered[col] = pd.to_numeric(ordered[col], errors="raise")

    arr = ordered.to_numpy(dtype=float)
    if not np.isfinite(arr).all():
        raise ValueError("Input features contain NaN or infinite values.")
    if (arr <= 0).any():
        raise ValueError("Iris morphological measurements (cm) must be strictly positive.")
    return ordered


def train_iris_pipeline(
    random_state: int = DEFAULT_RANDOM_STATE,
    test_size: float = 0.2,
) -> dict[str, Any]:
    """Train a reproducible StandardScaler + LogisticRegression pipeline on stratified Iris split."""
    df, provenance = load_iris_dataframe()
    X = df[FEATURE_COLUMNS]
    y = df["species"]

    X_train, X_test, y_train, y_test = train_test_split(
        X,
        y,
        test_size=test_size,
        stratify=y,
        random_state=random_state,
    )

    pipeline = Pipeline(
        [
            ("scaler", StandardScaler()),
            (
                "classifier",
                LogisticRegression(max_iter=500, random_state=random_state),
            ),
        ]
    )
    pipeline.fit(X_train, y_train)

    metrics = evaluate_classifier(pipeline, X_test, y_test)
    metadata = {
        "modelType": "Pipeline(StandardScaler + LogisticRegression)",
        "datasetProvenance": provenance,
        "featureNames": list(FEATURE_COLUMNS),
        "classLabels": [str(c) for c in pipeline.classes_],
        "randomState": random_state,
        "testSize": test_size,
        "trainRows": int(len(X_train)),
        "testRows": int(len(X_test)),
        "testAccuracy": metrics["accuracy"],
        "softwareVersions": {
            "python": platform.python_version(),
            "scikit_learn": sklearn.__version__,
            "pandas": pd.__version__,
            "numpy": np.__version__,
            "joblib": joblib.__version__,
        },
    }

    return {
        "pipeline": pipeline,
        "X_train": X_train,
        "X_test": X_test,
        "y_train": y_train,
        "y_test": y_test,
        "metrics": metrics,
        "metadata": metadata,
    }


def evaluate_classifier(
    model: Any,
    X_test: pd.DataFrame,
    y_test: pd.Series,
) -> dict[str, Any]:
    """Evaluate fitted classifier on held-out test set without data leakage."""
    y_pred = model.predict(X_test)
    acc = float(accuracy_score(y_test, y_pred))
    cm = confusion_matrix(y_test, y_pred, labels=list(model.classes_))
    report = classification_report(y_test, y_pred, output_dict=True)
    return {
        "accuracy": round(acc, 4),
        "confusion_matrix": cm.tolist(),
        "classification_report": report,
    }


def save_model_pickle(
    model: Any,
    filepath: str | Path,
    protocol: int = pickle.HIGHEST_PROTOCOL,
) -> Path:
    """Serialize a Python model object using pickle.dump() in binary write ('wb') mode."""
    out_path = Path(filepath)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    with open(out_path, "wb") as fh:
        pickle.dump(model, fh, protocol=protocol)
    return out_path


def load_trusted_model_pickle(filepath: str | Path) -> Any:
    """Load a locally generated, trusted Pickle artifact using binary read ('rb') mode.

    WARNING: Never call pickle.load() on untrusted files from unknown sources.
    """
    with open(filepath, "rb") as fh:
        return pickle.load(fh)  # noqa: S301


def save_model_joblib(
    model: Any,
    filepath: str | Path,
    compress: int | tuple[str, int] = 0,
) -> Path:
    """Serialize a model artifact using joblib.dump() with optional compression."""
    out_path = Path(filepath)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(model, out_path, compress=compress)
    return out_path


def load_trusted_model_joblib(filepath: str | Path) -> Any:
    """Load a locally generated, trusted Joblib artifact.

    WARNING: Never call joblib.load() on untrusted files from unknown sources.
    """
    return joblib.load(filepath)


def predict_with_probabilities(
    model: Any,
    raw_df: pd.DataFrame,
    expected_features: list[str] | None = None,
) -> list[dict[str, Any]]:
    """Validate raw inputs and return predicted labels plus probabilities mapped to classes_."""
    validated = validate_feature_frame(raw_df, expected_features)
    preds = model.predict(validated)
    probs = model.predict_proba(validated)
    classes = [str(c) for c in model.classes_]

    results: list[dict[str, Any]] = []
    for idx in range(len(validated)):
        prob_map = {
            cls_name: float(probs[idx, col_idx])
            for col_idx, cls_name in enumerate(classes)
        }
        results.append(
            {
                "rowIndex": idx,
                "features": validated.iloc[idx].to_dict(),
                "predictedClass": str(preds[idx]),
                "confidence": float(np.max(probs[idx])),
                "probabilities": prob_map,
            }
        )
    return results


def export_iris_inference_fixture(
    fixture_path: str | Path = "datasets/iris_model_fixture.json",
    samples_csv_path: str | Path = "datasets/iris_new_samples.csv",
) -> dict[str, Any]:
    """Export exact fitted StandardScaler + LogisticRegression weights and verified predictions."""
    trained = train_iris_pipeline(random_state=DEFAULT_RANDOM_STATE, test_size=0.2)
    pipeline: Pipeline = trained["pipeline"]
    scaler: StandardScaler = pipeline.named_steps["scaler"]
    clf: LogisticRegression = pipeline.named_steps["classifier"]

    sample_rows = [
        # Typical Setosa, Versicolor, Virginica
        {"sample_id": "IRIS-01", "label_note": "Typical Setosa", "sepal_length_cm": 5.1, "sepal_width_cm": 3.5, "petal_length_cm": 1.4, "petal_width_cm": 0.2},
        {"sample_id": "IRIS-02", "label_note": "Compact Setosa", "sepal_length_cm": 4.6, "sepal_width_cm": 3.1, "petal_length_cm": 1.5, "petal_width_cm": 0.2},
        {"sample_id": "IRIS-03", "label_note": "Typical Versicolor", "sepal_length_cm": 6.0, "sepal_width_cm": 2.9, "petal_length_cm": 4.5, "petal_width_cm": 1.5},
        {"sample_id": "IRIS-04", "label_note": "Short Versicolor", "sepal_length_cm": 5.5, "sepal_width_cm": 2.4, "petal_length_cm": 3.8, "petal_width_cm": 1.1},
        {"sample_id": "IRIS-05", "label_note": "Typical Virginica", "sepal_length_cm": 6.9, "sepal_width_cm": 3.1, "petal_length_cm": 5.4, "petal_width_cm": 2.1},
        {"sample_id": "IRIS-06", "label_note": "Large Virginica", "sepal_length_cm": 7.6, "sepal_width_cm": 3.0, "petal_length_cm": 6.6, "petal_width_cm": 2.1},
        # Class-boundary / ambiguous cases
        {"sample_id": "IRIS-07", "label_note": "Versicolor/Virginica boundary", "sepal_length_cm": 6.2, "sepal_width_cm": 2.8, "petal_length_cm": 4.8, "petal_width_cm": 1.8},
        {"sample_id": "IRIS-08", "label_note": "Close Versicolor/Virginica overlap", "sepal_length_cm": 5.9, "sepal_width_cm": 3.0, "petal_length_cm": 5.1, "petal_width_cm": 1.8},
        {"sample_id": "IRIS-09", "label_note": "Small-petal borderline", "sepal_length_cm": 5.0, "sepal_width_cm": 2.3, "petal_length_cm": 3.3, "petal_width_cm": 1.0},
        # Edge cases (extreme valid measurements)
        {"sample_id": "IRIS-10", "label_note": "Very small flower edge", "sepal_length_cm": 4.3, "sepal_width_cm": 2.0, "petal_length_cm": 1.0, "petal_width_cm": 0.1},
        {"sample_id": "IRIS-11", "label_note": "Very large flower edge", "sepal_length_cm": 7.9, "sepal_width_cm": 4.4, "petal_length_cm": 6.9, "petal_width_cm": 2.5},
    ]

    samples_df = pd.DataFrame(sample_rows)
    samples_out = Path(samples_csv_path)
    samples_out.parent.mkdir(parents=True, exist_ok=True)
    samples_df[["sample_id", *FEATURE_COLUMNS, "label_note"]].to_csv(samples_out, index=False)

    predictions = predict_with_probabilities(pipeline, samples_df[FEATURE_COLUMNS])
    reference_cases = []
    for row_meta, pred in zip(sample_rows, predictions, strict=True):
        reference_cases.append(
            {
                "sampleId": row_meta["sample_id"],
                "note": row_meta["label_note"],
                "input": [row_meta[col] for col in FEATURE_COLUMNS],
                "expectedClass": pred["predictedClass"],
                "expectedProbabilities": [
                    pred["probabilities"][cls_name]
                    for cls_name in trained["metadata"]["classLabels"]
                ],
            }
        )

    fixture = {
        "schemaVersion": "1.0.0",
        "metadata": trained["metadata"],
        "preprocessing": {
            "type": "StandardScaler",
            "mean": [float(v) for v in scaler.mean_],
            "scale": [float(v) for v in scaler.scale_],
        },
        "classifier": {
            "type": "LogisticRegression",
            "probabilityMethod": "multinomial_softmax",
            "classes": [str(c) for c in clf.classes_],
            "coef": [[float(x) for x in row] for row in clf.coef_],
            "intercept": [float(x) for x in clf.intercept_],
        },
        "referenceCases": reference_cases,
    }

    out_path = Path(fixture_path)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(fixture, indent=2) + "\n", encoding="utf-8")
    return fixture


def export_extended_parity_suite(
    parity_path: str | Path = "website/tests/fixtures/iris_extended_parity.json",
) -> dict[str, Any]:
    """Generate 120 additional deterministic Iris vectors (test split, boundary, near-tie, extremes)."""
    trained = train_iris_pipeline(random_state=DEFAULT_RANDOM_STATE, test_size=0.2)
    pipeline: Pipeline = trained["pipeline"]
    X_test: pd.DataFrame = trained["X_test"]
    rng = np.random.default_rng(DEFAULT_RANDOM_STATE)

    cases_raw: list[tuple[str, str, list[float]]] = []

    # 1. All 30 stratified Iris held-out test rows
    for idx, (_, row) in enumerate(X_test.iterrows(), start=1):
        vec = [round(float(row[c]), 4) for c in FEATURE_COLUMNS]
        cases_raw.append((f"EXT-TEST-{idx:03d}", "Held-out stratified Iris test sample", vec))

    # 2. 30 realistic class variations (10 around typical Setosa, 10 Versicolor, 10 Virginica centroids)
    centroids = [
        ("Setosa region", [5.0, 3.4, 1.5, 0.25]),
        ("Versicolor region", [5.9, 2.8, 4.3, 1.35]),
        ("Virginica region", [6.6, 3.0, 5.5, 2.05]),
    ]
    for c_label, center in centroids:
        for _k in range(1, 11):
            jitter = rng.normal(0.0, 0.25, size=4)
            vec = [round(float(np.clip(center[j] + jitter[j], 0.1, 14.5)), 4) for j in range(4)]
            cases_raw.append((f"EXT-CLS-{len(cases_raw) + 1:03d}", c_label, vec))

    # 3. 30 decision-boundary & near-tie interpolations (including Versicolor/Virginica transition)
    for k in range(1, 31):
        alpha = (k - 1) / 29.0
        # Interpolate cleanly through decision region around Versicolor <-> Virginica & Setosa <-> Versicolor
        if k <= 20:
            a = np.array([5.7, 2.7, 4.2, 1.3])
            b = np.array([6.5, 3.0, 5.4, 2.0])
            note = "Decision boundary Versicolor/Virginica sweep"
        else:
            a = np.array([5.1, 3.4, 1.8, 0.4])
            b = np.array([5.6, 2.8, 3.6, 1.1])
            note = "Decision boundary Setosa/Versicolor sweep"
        w = (1.0 - alpha) * a + alpha * b + rng.normal(0.0, 0.04, size=4)
        vec = [round(float(np.clip(v, 0.1, 14.5)), 4) for v in w]
        cases_raw.append((f"EXT-BND-{k:03d}", note, vec))

    # 4. 30 valid extreme & corner feature combinations within strict bounds (0, 15] cm
    for k in range(1, 31):
        low_high = [
            round(float(rng.uniform(0.2, 14.8)), 4)
            for _ in range(4)
        ]
        if k == 1:
            low_high = [0.2, 0.2, 0.2, 0.1]
        elif k == 2:
            low_high = [14.8, 14.5, 14.8, 14.5]
        cases_raw.append((f"EXT-EDGE-{k:03d}", "Valid extreme/corner vector", low_high))

    df_inputs = pd.DataFrame([c[2] for c in cases_raw], columns=FEATURE_COLUMNS)
    preds = predict_with_probabilities(pipeline, df_inputs)

    parity_cases = []
    for (sample_id, note, vec), pred in zip(cases_raw, preds, strict=True):
        parity_cases.append(
            {
                "sampleId": sample_id,
                "note": note,
                "input": vec,
                "expectedClass": pred["predictedClass"],
                "expectedProbabilities": [
                    pred["probabilities"][cls_name]
                    for cls_name in trained["metadata"]["classLabels"]
                ],
            }
        )

    payload = {
        "schemaVersion": "1.0.0",
        "metadata": trained["metadata"],
        "caseCount": len(parity_cases),
        "cases": parity_cases,
    }
    out = Path(parity_path)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")
    return payload


def load_csv_dataset(csv_path: str | Path) -> pd.DataFrame:
    """Load a CSV file via pandas.read_csv() and fail clearly on empty files."""
    path = Path(csv_path)
    if not path.exists():
        raise FileNotFoundError(f"Dataset not found: {path}")
    try:
        df = pd.read_csv(path)
    except pd.errors.EmptyDataError as exc:
        raise ValueError(f"Dataset contains no columns or data: {path}") from exc
    if df.empty:
        raise ValueError(f"Dataset contains header only (0 rows): {path}")
    return df


def load_json_dataset(json_path: str | Path) -> Any:
    """Load a UTF-8 JSON artifact or sample request payload cleanly."""
    path = Path(json_path)
    if not path.exists():
        raise FileNotFoundError(f"JSON file not found: {path}")
    return json.loads(path.read_text(encoding="utf-8"))


def clean_and_validate_batch_frame(
    df: pd.DataFrame,
    expected_features: list[str] | None = None,
    drop_duplicates: bool = False,
) -> tuple[pd.DataFrame, list[dict[str, Any]], dict[str, Any]]:
    """Inspect missing columns, coerce feature types row-by-row, and isolate invalid rows."""
    cols = expected_features or FEATURE_COLUMNS
    missing_cols = [c for c in cols if c not in df.columns]
    if missing_cols:
        raise ValueError(f"Missing required column(s): {missing_cols}")

    work = df.copy()
    work["_source_index"] = list(range(len(work)))
    duplicate_count = int(work.duplicated(subset=cols).sum())
    if drop_duplicates and duplicate_count > 0:
        work = work.drop_duplicates(subset=cols, keep="first").copy()

    valid_indices: list[Any] = []
    invalid_rows: list[dict[str, Any]] = []
    coerced: dict[str, list[float]] = {c: [] for c in cols}

    for row_idx, row in work.iterrows():
        row_errors: list[str] = []
        parsed_vals: dict[str, float] = {}
        for c in cols:
            raw_val = row[c]
            try:
                num = float(raw_val)
            except (TypeError, ValueError):
                row_errors.append(f"{c} non-numeric ({raw_val!r})")
                continue
            if not math.isfinite(num):
                row_errors.append(f"{c} non-finite ({raw_val!r})")
            elif num <= 0.0 or num > 15.0:
                row_errors.append(f"{c} out of range (0, 15]: {num}")
            else:
                parsed_vals[c] = num

        if row_errors:
            invalid_rows.append(
                {
                    "rowIndex": int(row["_source_index"]),
                    "errors": row_errors,
                }
            )
        else:
            valid_indices.append(row_idx)
            for c in cols:
                coerced[c].append(parsed_vals[c])

    valid_df = work.loc[valid_indices].drop(columns=["_source_index"]).copy()
    for c in cols:
        valid_df[c] = coerced[c]

    diagnostics = {
        "inputRows": int(len(df)),
        "validRows": int(len(valid_df)),
        "invalidRows": int(len(invalid_rows)),
        "duplicateFeatureRows": duplicate_count,
    }
    return valid_df, invalid_rows, diagnostics


def apply_standard_scaling(
    df: pd.DataFrame,
    mean: list[float],
    scale: list[float],
    expected_features: list[str] | None = None,
) -> pd.DataFrame:
    """Apply z = (x - mean) / safe_scale reusing training statistics and zero-variance guards."""
    cols = expected_features or FEATURE_COLUMNS
    ordered = validate_feature_frame(df, cols)
    arr = ordered.to_numpy(dtype=float)
    mean_arr = np.asarray(mean, dtype=float)
    scale_arr = np.asarray(scale, dtype=float)
    safe_scale = np.where(scale_arr == 0.0, 1.0, scale_arr)
    scaled = (arr - mean_arr) / safe_scale
    return pd.DataFrame(scaled, columns=cols, index=ordered.index)


def predict_batch_dataframe(
    model: Any,
    df: pd.DataFrame,
    expected_features: list[str] | None = None,
    include_probabilities: bool = True,
) -> pd.DataFrame:
    """Validate and predict all rows cleanly, preserving metadata columns and exact row order."""
    cols = expected_features or FEATURE_COLUMNS
    validated = validate_feature_frame(df, cols)
    out = df.copy()
    for c in cols:
        out[c] = validated[c]
    preds = model.predict(validated)
    out["predicted_species"] = [str(p) for p in preds]
    if include_probabilities and hasattr(model, "predict_proba"):
        probs = model.predict_proba(validated)
        classes = [str(c) for c in model.classes_]
        for col_idx, cls_name in enumerate(classes):
            out[f"prob_{cls_name}"] = np.round(probs[:, col_idx].astype(float), 6)
        out["confidence"] = np.round(np.max(probs, axis=1).astype(float), 6)
    return out


def run_chunked_batch_prediction(
    model: Any,
    input_csv: str | Path,
    output_csv: str | Path,
    chunksize: int = 250,
    overwrite: bool = False,
    expected_features: list[str] | None = None,
) -> dict[str, Any]:
    """Process input_csv in chunks via pd.read_csv(..., chunksize=...), writing output atomically."""
    if chunksize <= 0:
        raise ValueError("chunksize must be a positive integer.")
    in_path = Path(input_csv)
    out_path = Path(output_csv)
    if not in_path.exists():
        raise FileNotFoundError(f"Input CSV not found: {in_path}")
    if out_path.exists() and not overwrite:
        raise FileExistsError(
            f"Refusing to overwrite existing output CSV without overwrite=True: {out_path}"
        )

    out_path.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp_name = tempfile.mkstemp(prefix=".tmp_batch_", suffix=".csv", dir=out_path.parent)
    os.close(fd)
    tmp_path = Path(tmp_name)

    total_rows = 0
    chunk_count = 0
    try:
        try:
            reader = pd.read_csv(in_path, chunksize=chunksize)
            for chunk_idx, chunk in enumerate(reader):
                scored_chunk = predict_batch_dataframe(
                    model, chunk, expected_features=expected_features
                )
                scored_chunk.to_csv(
                    tmp_path,
                    mode="w" if chunk_idx == 0 else "a",
                    header=(chunk_idx == 0),
                    index=False,
                )
                total_rows += int(len(scored_chunk))
                chunk_count += 1
        except pd.errors.EmptyDataError as exc:
            raise ValueError(f"Input CSV has no readable columns or data: {in_path}") from exc

        if total_rows == 0:
            raise ValueError(f"Input CSV contains 0 data rows: {in_path}")

        os.replace(tmp_path, out_path)
    finally:
        if tmp_path.exists():
            tmp_path.unlink(missing_ok=True)

    return {
        "inputCsv": str(in_path),
        "outputCsv": str(out_path),
        "chunksize": chunksize,
        "chunksProcessed": chunk_count,
        "rowsProcessed": total_rows,
        "modelVersion": MODEL_VERSION,
    }


def validate_api_prediction_record(record: Any) -> dict[str, float]:
    """Strictly validate one JSON API record (named Iris features; rejects bool/NaN/Inf/extra)."""
    if not isinstance(record, dict):
        raise ValueError("Record must be a JSON object mapping Iris feature names to numbers.")

    unexpected = [k for k in record if k not in FEATURE_COLUMNS]
    if unexpected:
        raise ValueError(f"Unexpected feature key(s): {unexpected}")

    missing = [c for c in FEATURE_COLUMNS if c not in record]
    if missing:
        raise ValueError(f"Missing required feature key(s): {missing}")

    clean: dict[str, float] = {}
    for col in FEATURE_COLUMNS:
        val = record[col]
        if isinstance(val, bool) or not isinstance(val, (int, float)):
            raise ValueError(f"Feature '{col}' must be a JSON number (got {type(val).__name__}).")
        fval = float(val)
        if not math.isfinite(fval):
            raise ValueError(f"Feature '{col}' must be finite.")
        if fval <= 0.0 or fval > 15.0:
            raise ValueError(f"Feature '{col}' ({fval}) must lie within (0, 15] cm.")
        clean[col] = fval
    return clean


def validate_api_batch_payload(
    payload: Any,
    max_batch: int = 100,
) -> list[dict[str, float]]:
    """Validate POST /predict-batch JSON body with explicit max record limit."""
    if not isinstance(payload, dict) or "records" not in payload:
        raise ValueError("Batch payload must be a JSON object with a 'records' list.")
    records = payload["records"]
    if not isinstance(records, list):
        raise ValueError("Field 'records' must be a JSON array.")
    if len(records) == 0:
        raise ValueError("Field 'records' cannot be empty.")
    if len(records) > max_batch:
        raise ValueError(f"Batch size {len(records)} exceeds documented limit of {max_batch}.")
    return [validate_api_prediction_record(rec) for rec in records]


if __name__ == "__main__":
    exported = export_iris_inference_fixture()
    ext_parity = export_extended_parity_suite()
    print("Exported Iris fixture:", json.dumps(exported["metadata"], indent=2))
    print(f"Exported Extended Parity Suite: {ext_parity['caseCount']} cases")
    for case in exported["referenceCases"]:
        print(
            f"  {case['sampleId']} ({case['note']}): {case['expectedClass']} | "
            f"probs={[round(p, 4) for p in case['expectedProbabilities']]}"
        )
