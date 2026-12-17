"""Mini Project 1 — Training & Serialization Script (train_model.py)."""

from __future__ import annotations

import argparse
import json
import pickle
import platform
from pathlib import Path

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

FEATURE_COLUMNS = [
    "sepal_length_cm",
    "sepal_width_cm",
    "petal_length_cm",
    "petal_width_cm",
]
SPECIES_NAMES = ["setosa", "versicolor", "virginica"]


def train_and_export(output_dir: str | Path = "artifacts", random_state: int = 42) -> dict[str, object]:
    """Train reproducible Iris Pipeline and export Pickle, Joblib, and metadata JSON."""
    iris = load_iris(as_frame=False)
    X = pd.DataFrame(iris.data, columns=FEATURE_COLUMNS)
    y = pd.Series([SPECIES_NAMES[idx] for idx in iris.target], name="species")

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, stratify=y, random_state=random_state
    )

    pipeline = Pipeline(
        [
            ("scaler", StandardScaler()),
            ("classifier", LogisticRegression(max_iter=500, random_state=random_state)),
        ]
    )
    pipeline.fit(X_train, y_train)
    test_acc = round(float(accuracy_score(y_test, pipeline.predict(X_test))), 4)

    out_dir = Path(output_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    pkl_path = out_dir / "iris_pipeline.pkl"
    jbl_path = out_dir / "iris_pipeline.joblib"
    meta_path = out_dir / "model_metadata.json"

    with open(pkl_path, "wb") as fh:
        pickle.dump(pipeline, fh, protocol=pickle.HIGHEST_PROTOCOL)
    joblib.dump(pipeline, jbl_path, compress=3)

    # Verify immediate round-trip parity (strictly trusted freshly generated local artifacts)
    with open(pkl_path, "rb") as fh:
        restored_pkl = pickle.load(fh)  # noqa: S301 — freshly generated local artifact
    restored_jbl = joblib.load(jbl_path)
    orig_probs = pipeline.predict_proba(X_test)
    max_diff_pkl = float(np.max(np.abs(orig_probs - restored_pkl.predict_proba(X_test))))
    max_diff_jbl = float(np.max(np.abs(orig_probs - restored_jbl.predict_proba(X_test))))

    metadata = {
        "project": "MP01_Iris_Model_Deployment",
        "modelType": "Pipeline(StandardScaler + LogisticRegression)",
        "features": FEATURE_COLUMNS,
        "classes": [str(c) for c in pipeline.classes_],
        "randomState": random_state,
        "testAccuracy": test_acc,
        "pickleBytes": pkl_path.stat().st_size,
        "joblibBytes": jbl_path.stat().st_size,
        "roundTripMaxDiffPickle": max_diff_pkl,
        "roundTripMaxDiffJoblib": max_diff_jbl,
        "versions": {
            "python": platform.python_version(),
            "scikit_learn": sklearn.__version__,
            "joblib": joblib.__version__,
        },
    }
    meta_path.write_text(json.dumps(metadata, indent=2) + "\n", encoding="utf-8")
    return {
        "pkl_path": str(pkl_path),
        "jbl_path": str(jbl_path),
        "meta_path": str(meta_path),
        "metadata": metadata,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Train and serialize Mini Project 1 Iris model.")
    parser.add_argument("--output-dir", default="artifacts", help="Target directory for artifacts")
    args = parser.parse_args()

    res = train_and_export(args.output_dir)
    meta = res["metadata"]
    print(
        f"[train_model] Test Accuracy: {meta['testAccuracy']} | "  # type: ignore[index]
        f"Saved Pickle ({meta['pickleBytes']} B) & Joblib ({meta['joblibBytes']} B)"  # type: ignore[index]
    )


if __name__ == "__main__":
    main()
