"""P14: Loading a Trusted Model Using Pickle (pickle.load).

Recommended Unit 2 practical aligned with subtopics 2.2.1, 2.2.2, 2.3.2, 2.4.1.
Security Warning: Never pass untrusted .pkl files to pickle.load().
"""

from __future__ import annotations

import pickle
import tempfile
from pathlib import Path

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


def create_trusted_pickle_fixture(pkl_path: Path) -> Path:
    """Train and serialize a trusted local Iris pipeline."""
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
    with open(pkl_path, "wb") as fh:
        pickle.dump(pipeline, fh, protocol=pickle.HIGHEST_PROTOCOL)
    return pkl_path


def load_trusted_and_predict_pickle(pkl_path: str | Path) -> list[str]:
    """Load a locally generated trusted Pickle model using 'rb' and run predict()."""
    with open(pkl_path, "rb") as fh:
        restored_model = pickle.load(fh)  # noqa: S301 — trusted local artifact only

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
    with tempfile.TemporaryDirectory(prefix="cloudml_p14_") as tmp:
        pkl_path = create_trusted_pickle_fixture(Path(tmp) / "iris_trusted.pkl")
        preds = load_trusted_and_predict_pickle(pkl_path)
        print("=== P14: Loading Trusted Model with pickle.load() ===")
        print("Predictions on 3 new samples:", preds)


if __name__ == "__main__":
    main()
