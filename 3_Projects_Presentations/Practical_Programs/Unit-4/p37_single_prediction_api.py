"""P37: Creating a Single-Record POST /predict ML API Endpoint.

Recommended Unit 4 practical aligned with subtopics 4.2.2, 4.2.3 & 4.4.1.
"""

from __future__ import annotations

import math
import pandas as pd
from flask import Flask, jsonify, request
from sklearn.datasets import load_iris
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

FEATURE_COLUMNS = ["sepal_length_cm", "sepal_width_cm", "petal_length_cm", "petal_width_cm"]
SPECIES_NAMES = ["setosa", "versicolor", "virginica"]


def create_single_predict_app() -> Flask:
    app = Flask(__name__)
    iris = load_iris()
    X = pd.DataFrame(iris.data, columns=FEATURE_COLUMNS)
    y = pd.Series([SPECIES_NAMES[i] for i in iris.target])
    X_train, _, y_train, _ = train_test_split(X, y, test_size=0.2, stratify=y, random_state=42)
    app.config["MODEL"] = Pipeline([("scaler", StandardScaler()), ("classifier", LogisticRegression(max_iter=500, random_state=42))]).fit(X_train, y_train)

    @app.route("/predict", methods=["POST"])
    def predict():
        if not request.is_json:
            return jsonify({"error": "UNSUPPORTED_MEDIA_TYPE"}), 415
        body = request.get_json(silent=True)
        if not isinstance(body, dict) or any(c not in body for c in FEATURE_COLUMNS) or any(k not in FEATURE_COLUMNS for k in body):
            return jsonify({"error": "INVALID_SCHEMA", "expected": FEATURE_COLUMNS}), 400
        clean: dict[str, float] = {}
        for col in FEATURE_COLUMNS:
            v = body[col]
            if isinstance(v, bool) or not isinstance(v, (int, float)):
                return jsonify({"error": "INVALID_TYPE", "field": col}), 400
            fv = float(v)
            if not math.isfinite(fv) or fv <= 0.0 or fv > 15.0:
                return jsonify({"error": "OUT_OF_RANGE", "field": col}), 422
            clean[col] = fv

        pipe = app.config["MODEL"]
        df = pd.DataFrame([clean], columns=FEATURE_COLUMNS)
        pred = str(pipe.predict(df)[0])
        probs = pipe.predict_proba(df)[0]
        return jsonify(
            {
                "predicted_class": pred,
                "probabilities": {str(c): round(float(probs[i]), 6) for i, c in enumerate(pipe.classes_)},
                "model_version": "iris-logreg-v1.0.0",
            }
        ), 200

    return app


def main() -> None:
    app = create_single_predict_app()
    with app.test_client() as client:
        r = client.post("/predict", json={"sepal_length_cm": 5.1, "sepal_width_cm": 3.5, "petal_length_cm": 1.4, "petal_width_cm": 0.2})
        print("=== P37: POST /predict ===")
        print("Status:", r.status_code, r.get_json())


if __name__ == "__main__":
    main()
