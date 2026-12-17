"""P39: Creating a Bounded Batch Prediction API Endpoint (POST /predict-batch).

Recommended Unit 4 practical aligned with subtopics 4.2.3, 4.3.1, 4.3.2 & 4.4.1.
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
MAX_BATCH = 100


def create_batch_app() -> Flask:
    app = Flask(__name__)
    iris = load_iris()
    X = pd.DataFrame(iris.data, columns=FEATURE_COLUMNS)
    y = pd.Series([SPECIES_NAMES[i] for i in iris.target])
    X_train, _, y_train, _ = train_test_split(X, y, test_size=0.2, stratify=y, random_state=42)
    app.config["MODEL"] = Pipeline([("scaler", StandardScaler()), ("classifier", LogisticRegression(max_iter=500, random_state=42))]).fit(X_train, y_train)

    @app.route("/predict-batch", methods=["POST"])
    def predict_batch():
        if not request.is_json:
            return jsonify({"error": "UNSUPPORTED_MEDIA_TYPE"}), 415
        body = request.get_json(silent=True)
        if not isinstance(body, dict) or not isinstance(body.get("records"), list):
            return jsonify({"error": "INVALID_BATCH_SCHEMA"}), 400
        records = body["records"]
        if len(records) == 0:
            return jsonify({"error": "EMPTY_BATCH"}), 400
        if len(records) > MAX_BATCH:
            return jsonify({"error": "BATCH_TOO_LARGE", "max_batch": MAX_BATCH}), 422

        clean_rows: list[dict[str, float]] = []
        for idx, rec in enumerate(records):
            if not isinstance(rec, dict) or any(c not in rec for c in FEATURE_COLUMNS) or any(k not in FEATURE_COLUMNS for k in rec):
                return jsonify({"error": "INVALID_RECORD_SCHEMA", "index": idx}), 400
            clean_row: dict[str, float] = {}
            for col in FEATURE_COLUMNS:
                v = rec[col]
                if isinstance(v, bool) or not isinstance(v, (int, float)):
                    return jsonify({"error": "INVALID_TYPE", "index": idx, "field": col}), 400
                fv = float(v)
                if not math.isfinite(fv) or fv <= 0.0 or fv > 15.0:
                    return jsonify({"error": "OUT_OF_RANGE", "index": idx, "field": col}), 422
                clean_row[col] = fv
            clean_rows.append(clean_row)

        pipe = app.config["MODEL"]
        df = pd.DataFrame(clean_rows, columns=FEATURE_COLUMNS)
        preds = pipe.predict(df)
        probs = pipe.predict_proba(df)
        classes = [str(c) for c in pipe.classes_]
        out = [
            {
                "index": i,
                "predicted_class": str(preds[i]),
                "probabilities": {classes[j]: round(float(probs[i, j]), 6) for j in range(len(classes))},
            }
            for i in range(len(clean_rows))
        ]
        return jsonify({"count": len(out), "predictions": out, "model_version": "iris-logreg-v1.0.0"}), 200

    return app


def main() -> None:
    app = create_batch_app()
    with app.test_client() as client:
        r_ok = client.post(
            "/predict-batch",
            json={
                "records": [
                    {"sepal_length_cm": 5.1, "sepal_width_cm": 3.5, "petal_length_cm": 1.4, "petal_width_cm": 0.2},
                    {"sepal_length_cm": 6.0, "sepal_width_cm": 2.9, "petal_length_cm": 4.5, "petal_width_cm": 1.5},
                    {"sepal_length_cm": 6.9, "sepal_width_cm": 3.1, "petal_length_cm": 5.4, "petal_width_cm": 2.1},
                ]
            },
        )
        print("=== P39: POST /predict-batch ===")
        print("Status:", r_ok.status_code, "| Count:", r_ok.get_json()["count"])
        too_many = [{"sepal_length_cm": 5.1, "sepal_width_cm": 3.5, "petal_length_cm": 1.4, "petal_width_cm": 0.2}] * 101
        print("Oversized (101) status:", client.post("/predict-batch", json={"records": too_many}).status_code)


if __name__ == "__main__":
    main()
