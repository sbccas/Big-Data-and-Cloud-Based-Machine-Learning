"""P18: Predicting New Data with Explicit Input Schema Validation.

Recommended Unit 2 practical aligned with subtopics 2.3.3 & 2.4.3.
"""

from __future__ import annotations

from pathlib import Path
import numpy as np
import pandas as pd
from sklearn.datasets import load_iris
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

FEATURE_COLUMNS = [
    "sepal_length_cm",
    "sepal_width_cm",
    "petal_length_cm",
    "petal_width_cm",
]
SPECIES_NAMES = ["setosa", "versicolor", "virginica"]
DEFAULT_SAMPLES_REL = "datasets/iris_new_samples.csv"
EMBEDDED_SAMPLE_ROWS = [
    {"sample_id": "IRIS-01", "sepal_length_cm": 5.1, "sepal_width_cm": 3.5, "petal_length_cm": 1.4, "petal_width_cm": 0.2, "label_note": "Embedded Typical Setosa"},
    {"sample_id": "IRIS-03", "sepal_length_cm": 6.0, "sepal_width_cm": 2.9, "petal_length_cm": 4.5, "petal_width_cm": 1.5, "label_note": "Embedded Typical Versicolor"},
    {"sample_id": "IRIS-05", "sepal_length_cm": 6.9, "sepal_width_cm": 3.1, "petal_length_cm": 5.4, "petal_width_cm": 2.1, "label_note": "Embedded Typical Virginica"},
    {"sample_id": "IRIS-07", "sepal_length_cm": 6.2, "sepal_width_cm": 2.8, "petal_length_cm": 4.8, "petal_width_cm": 1.8, "label_note": "Embedded Boundary"},
]


def load_samples_dataframe(csv_path: str | Path = DEFAULT_SAMPLES_REL) -> pd.DataFrame:
    """Resolve CSV locally (repo, script-adjacent, or CWD) or use embedded standalone samples."""
    requested = Path(csv_path)
    if str(csv_path) != DEFAULT_SAMPLES_REL:
        return pd.read_csv(requested)

    candidates = [
        requested,
        Path(__file__).resolve().parent / "datasets" / "iris_new_samples.csv",
        Path(__file__).resolve().parent / "iris_new_samples.csv",
        Path("iris_new_samples.csv"),
    ]
    for candidate in candidates:
        if candidate.exists():
            return pd.read_csv(candidate)

    return pd.DataFrame(EMBEDDED_SAMPLE_ROWS)


def validate_iris_inputs(df: pd.DataFrame) -> pd.DataFrame:
    """Validate missing columns, column order, numeric types, finite values, and positive bounds."""
    missing = [c for c in FEATURE_COLUMNS if c not in df.columns]
    if missing:
        raise ValueError(f"Missing required column(s): {missing}")
    ordered = df[FEATURE_COLUMNS].copy()
    for col in FEATURE_COLUMNS:
        ordered[col] = pd.to_numeric(ordered[col], errors="raise")
    arr = ordered.to_numpy(dtype=float)
    if not np.isfinite(arr).all():
        raise ValueError("Input contains NaN or infinite values.")
    if (arr <= 0).any():
        raise ValueError("Measurements must be strictly positive (> 0 cm).")
    return ordered


def score_new_samples(csv_path: str | Path = "datasets/iris_new_samples.csv") -> pd.DataFrame:
    """Train Iris pipeline and predict labels on validated rows from csv_path."""
    iris = load_iris(as_frame=False)
    X = pd.DataFrame(iris.data, columns=FEATURE_COLUMNS)
    y = pd.Series([SPECIES_NAMES[idx] for idx in iris.target])
    X_train, _, y_train, _ = train_test_split(
        X, y, test_size=0.2, stratify=y, random_state=42
    )
    pipeline = Pipeline(
        [
            ("scaler", StandardScaler()),
            ("classifier", LogisticRegression(max_iter=500, random_state=42)),
        ]
    )
    pipeline.fit(X_train, y_train)

    raw_df = load_samples_dataframe(csv_path)
    X_new = validate_iris_inputs(raw_df)
    out = raw_df.copy()
    out["predicted_species"] = pipeline.predict(X_new)
    return out


def main() -> None:
    scored = score_new_samples()
    print("=== P18: Validating & Predicting New Data ===")
    print(scored[["sample_id", "predicted_species", "label_note"]].to_string(index=False))


if __name__ == "__main__":
    main()
