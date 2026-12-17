"""Train trusted Pipeline(StandardScaler + LogisticRegression) artifact for Mini Project 2."""

from __future__ import annotations

import argparse
import json
from pathlib import Path
import joblib
import pandas as pd
from sklearn.datasets import load_iris
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

FEATURE_COLUMNS = ["sepal_length_cm", "sepal_width_cm", "petal_length_cm", "petal_width_cm"]
SPECIES_NAMES = ["setosa", "versicolor", "virginica"]


def train_and_save(output_dir: str | Path = "artifacts") -> dict[str, object]:
    out = Path(output_dir)
    out.mkdir(parents=True, exist_ok=True)

    iris = load_iris()
    X = pd.DataFrame(iris.data, columns=FEATURE_COLUMNS)
    y = pd.Series([SPECIES_NAMES[i] for i in iris.target])
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, stratify=y, random_state=42)

    pipe = Pipeline([("scaler", StandardScaler()), ("classifier", LogisticRegression(max_iter=500, random_state=42))])
    pipe.fit(X_train, y_train)
    acc = round(float(accuracy_score(y_test, pipe.predict(X_test))), 4)

    model_path = out / "iris_pipeline.joblib"
    joblib.dump(pipe, model_path, compress=3)

    meta = {"modelVersion": "iris-logreg-v1.0.0", "testAccuracy": acc, "features": FEATURE_COLUMNS, "classes": SPECIES_NAMES}
    (out / "model_metadata.json").write_text(json.dumps(meta, indent=2) + "\n", encoding="utf-8")
    return {"model_path": str(model_path), "test_accuracy": acc}


def main() -> None:
    parser = argparse.ArgumentParser(description="Train Mini Project 2 batch inference model.")
    parser.add_argument("--output-dir", default="artifacts")
    args = parser.parse_args()
    res = train_and_save(args.output_dir)
    print(f"[MP02 train] Saved trusted model: {res['model_path']} | Test accuracy: {res['test_accuracy']}")


if __name__ == "__main__":
    main()
