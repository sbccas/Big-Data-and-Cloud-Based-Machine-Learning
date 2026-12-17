"""P28: Predicting Cloud/Batch Datasets Using a Trusted Stored Model.

Recommended Unit 3 practical aligned with subtopics 3.3.1, 3.3.2 & 3.4.3.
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

FEATURE_COLUMNS = ["sepal_length_cm", "sepal_width_cm", "petal_length_cm", "petal_width_cm"]
SPECIES_NAMES = ["setosa", "versicolor", "virginica"]
FALLBACK_VALID = [
    {"record_id": "REC-000001", "sepal_length_cm": 5.1, "sepal_width_cm": 3.5, "petal_length_cm": 1.4, "petal_width_cm": 0.2},
    {"record_id": "REC-000002", "sepal_length_cm": 6.0, "sepal_width_cm": 2.9, "petal_length_cm": 4.5, "petal_width_cm": 1.5},
    {"record_id": "REC-000003", "sepal_length_cm": 6.9, "sepal_width_cm": 3.1, "petal_length_cm": 5.4, "petal_width_cm": 2.1},
]


def load_batch_input() -> pd.DataFrame:
    for cand in [
        Path("datasets/iris_batch_valid.csv"),
        Path(__file__).resolve().parent / "datasets" / "iris_batch_valid.csv",
        Path("iris_batch_valid.csv"),
    ]:
        if cand.exists():
            return pd.read_csv(cand)
    return pd.DataFrame(FALLBACK_VALID)


def score_with_trusted_artifact() -> pd.DataFrame:
    iris = load_iris()
    X = pd.DataFrame(iris.data, columns=FEATURE_COLUMNS)
    y = pd.Series([SPECIES_NAMES[i] for i in iris.target])
    X_train, _, y_train, _ = train_test_split(X, y, test_size=0.2, stratify=y, random_state=42)

    pipe = Pipeline([("scaler", StandardScaler()), ("classifier", LogisticRegression(max_iter=500, random_state=42))])
    pipe.fit(X_train, y_train)

    with tempfile.TemporaryDirectory(prefix="cloudml_p28_") as tmp:
        art = Path(tmp) / "iris_pipeline.joblib"
        joblib.dump(pipe, art, compress=3)
        restored = joblib.load(art)  # Trusted locally generated artifact only

        df = load_batch_input()
        out = df.copy()
        out["predicted_species"] = restored.predict(df[FEATURE_COLUMNS])
        return out


def main() -> None:
    scored = score_with_trusted_artifact()
    print("=== P28: Scoring Cloud Batch Data Using Restored Model ===")
    print(f"Scored rows: {len(scored)}")
    print(scored[["record_id", "predicted_species"]].head(5).to_string(index=False))


if __name__ == "__main__":
    main()
