"""P36: Loading a Trusted Trained ML Model Once During Flask Startup.

Recommended Unit 4 practical aligned with subtopics 4.2.2 & 4.4.1.
"""

from __future__ import annotations

import tempfile
from pathlib import Path
import joblib
import pandas as pd
from flask import Flask, jsonify
from sklearn.datasets import load_iris
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

FEATURE_COLUMNS = ["sepal_length_cm", "sepal_width_cm", "petal_length_cm", "petal_width_cm"]
SPECIES_NAMES = ["setosa", "versicolor", "virginica"]


def train_trusted_artifact(dest: Path) -> Path:
    iris = load_iris()
    X = pd.DataFrame(iris.data, columns=FEATURE_COLUMNS)
    y = pd.Series([SPECIES_NAMES[i] for i in iris.target])
    X_train, _, y_train, _ = train_test_split(X, y, test_size=0.2, stratify=y, random_state=42)
    pipe = Pipeline([("scaler", StandardScaler()), ("classifier", LogisticRegression(max_iter=500, random_state=42))]).fit(X_train, y_train)
    joblib.dump(pipe, dest, compress=3)
    return dest


def create_app(model_path: str | Path | None = None) -> Flask:
    app = Flask(__name__)
    model = None
    if model_path and Path(model_path).exists():
        model = joblib.load(model_path)  # Trusted locally generated artifact only
    app.config["MODEL"] = model

    @app.route("/health", methods=["GET"])
    def health():
        if app.config["MODEL"] is None:
            return jsonify({"status": "unavailable", "model_loaded": False}), 503
        return jsonify({"status": "ok", "model_loaded": True, "classes": [str(c) for c in app.config["MODEL"].classes_]}), 200

    return app


def main() -> None:
    print("=== P36: Loading Trusted Model at Flask Initialization ===")
    app_no_model = create_app(None)
    with app_no_model.test_client() as c0:
        print("Without model /health:", c0.get("/health").status_code, c0.get("/health").get_json())

    with tempfile.TemporaryDirectory(prefix="cloudml_p36_") as tmp:
        art = train_trusted_artifact(Path(tmp) / "iris.joblib")
        app_ready = create_app(art)
        with app_ready.test_client() as c1:
            print("With trusted model /health:", c1.get("/health").status_code, c1.get("/health").get_json())


if __name__ == "__main__":
    main()
