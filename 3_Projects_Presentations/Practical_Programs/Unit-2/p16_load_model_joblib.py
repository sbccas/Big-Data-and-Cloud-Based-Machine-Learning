"""P16: Loading a Trusted Model Using Joblib (joblib.load).

Recommended Unit 2 practical aligned with subtopics 2.2.1, 2.2.3, 2.3.2, 2.4.2.
Security Warning: Never call joblib.load() on untrusted artifacts.
"""

from __future__ import annotations

import tempfile
from pathlib import Path

import joblib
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


def create_trusted_joblib_fixture(jbl_path: Path) -> Path:
    """Train and save a trusted local Iris pipeline via joblib.dump()."""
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
    joblib.dump(pipeline, jbl_path, compress=3)
    return jbl_path


def load_trusted_and_predict_joblib(jbl_path: str | Path) -> list[str]:
    """Load trusted Joblib model and predict unseen Iris observations."""
    restored_model = joblib.load(jbl_path)
    samples = pd.DataFrame(
        [
            [5.1, 3.5, 1.4, 0.2],
            [6.0, 2.9, 4.5, 1.5],
            [6.9, 3.1, 5.4, 2.1],
        ],
        columns=FEATURE_COLUMNS,
    )
    return [str(lbl) for lbl in restored_model.predict(samples)]


def main() -> None:
    with tempfile.TemporaryDirectory(prefix="cloudml_p16_") as tmp:
        jbl_path = create_trusted_joblib_fixture(Path(tmp) / "iris_trusted.joblib")
        preds = load_trusted_and_predict_joblib(jbl_path)
        print("=== P16: Loading Trusted Model with joblib.load() ===")
        print("Predictions on 3 new samples:", preds)


if __name__ == "__main__":
    main()
