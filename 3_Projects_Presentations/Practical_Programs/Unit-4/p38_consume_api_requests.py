"""P38: Consuming a Real Localhost Flask ML API Using requests.get() & requests.post().

Recommended Unit 4 practical aligned with subtopics 4.3.1, 4.3.2 & 4.4.2.
Uses Werkzeug make_server on an ephemeral localhost port (127.0.0.1:0) with guaranteed shutdown.
"""

from __future__ import annotations

import math
import threading
import pandas as pd
import requests
from flask import Flask, jsonify, request
from sklearn.datasets import load_iris
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from werkzeug.serving import make_server

FEATURE_COLUMNS = ["sepal_length_cm", "sepal_width_cm", "petal_length_cm", "petal_width_cm"]
SPECIES_NAMES = ["setosa", "versicolor", "virginica"]


def build_demo_app() -> Flask:
    app = Flask(__name__)
    iris = load_iris()
    X = pd.DataFrame(iris.data, columns=FEATURE_COLUMNS)
    y = pd.Series([SPECIES_NAMES[i] for i in iris.target])
    X_train, _, y_train, _ = train_test_split(X, y, test_size=0.2, stratify=y, random_state=42)
    app.config["MODEL"] = Pipeline([("scaler", StandardScaler()), ("classifier", LogisticRegression(max_iter=500, random_state=42))]).fit(X_train, y_train)

    @app.route("/health", methods=["GET"])
    def health():
        return jsonify({"status": "ok", "model_version": "iris-logreg-v1.0.0"}), 200

    @app.route("/predict", methods=["POST"])
    def predict():
        body = request.get_json(silent=True) or {}
        if any(c not in body for c in FEATURE_COLUMNS):
            return jsonify({"error": "MISSING_FIELDS"}), 400
        vals = [body[c] for c in FEATURE_COLUMNS]
        if any(isinstance(v, bool) or not isinstance(v, (int, float)) or not math.isfinite(float(v)) or float(v) <= 0 for v in vals):
            return jsonify({"error": "INVALID_INPUT"}), 422
        df = pd.DataFrame([vals], columns=FEATURE_COLUMNS)
        pipe = app.config["MODEL"]
        return jsonify({"predicted_class": str(pipe.predict(df)[0])}), 200

    return app


def run_live_localhost_roundtrip() -> dict[str, object]:
    app = build_demo_app()
    server = make_server("127.0.0.1", 0, app)
    port = server.server_port
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    base = f"http://127.0.0.1:{port}"
    try:
        r_health = requests.get(f"{base}/health", timeout=5.0)
        r_health.raise_for_status()
        r_pred = requests.post(
            f"{base}/predict",
            json={"sepal_length_cm": 6.2, "sepal_width_cm": 2.8, "petal_length_cm": 4.8, "petal_width_cm": 1.8},
            timeout=5.0,
        )
        r_pred.raise_for_status()
        return {"health": r_health.json(), "prediction": r_pred.json(), "port": port}
    finally:
        server.shutdown()
        server.server_close()


def main() -> None:
    res = run_live_localhost_roundtrip()
    print("=== P38: Python requests.get() & requests.post() ===")
    print(res)


if __name__ == "__main__":
    main()
