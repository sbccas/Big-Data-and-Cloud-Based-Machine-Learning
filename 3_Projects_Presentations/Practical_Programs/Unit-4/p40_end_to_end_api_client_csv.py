"""P40: End-to-End Python Requests Client Reading CSV & Exporting API Predictions.

Recommended Unit 4 practical aligned with subtopics 4.3.1-4.3.3, 4.4.1-4.4.3.
"""

from __future__ import annotations

import math
import tempfile
import threading
from pathlib import Path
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
FALLBACK_BATCH = [
    {"record_id": "REC-000001", "sepal_length_cm": 5.1, "sepal_width_cm": 3.5, "petal_length_cm": 1.4, "petal_width_cm": 0.2},
    {"record_id": "REC-000002", "sepal_length_cm": 6.0, "sepal_width_cm": 2.9, "petal_length_cm": 4.5, "petal_width_cm": 1.5},
    {"record_id": "REC-000003", "sepal_length_cm": 6.9, "sepal_width_cm": 3.1, "petal_length_cm": 5.4, "petal_width_cm": 2.1},
]


def load_batch_df() -> pd.DataFrame:
    for cand in [
        Path("datasets/iris_batch_valid.csv"),
        Path(__file__).resolve().parent / "datasets" / "iris_batch_valid.csv",
        Path("iris_batch_valid.csv"),
    ]:
        if cand.exists():
            return pd.read_csv(cand)
    return pd.DataFrame(FALLBACK_BATCH)


def build_service_app() -> Flask:
    app = Flask(__name__)
    iris = load_iris()
    X = pd.DataFrame(iris.data, columns=FEATURE_COLUMNS)
    y = pd.Series([SPECIES_NAMES[i] for i in iris.target])
    X_train, _, y_train, _ = train_test_split(X, y, test_size=0.2, stratify=y, random_state=42)
    app.config["MODEL"] = Pipeline([("scaler", StandardScaler()), ("classifier", LogisticRegression(max_iter=500, random_state=42))]).fit(X_train, y_train)

    @app.route("/health", methods=["GET"])
    def health():
        return jsonify({"status": "ok", "model_version": "iris-logreg-v1.0.0"}), 200

    @app.route("/predict-batch", methods=["POST"])
    def predict_batch():
        body = request.get_json(silent=True) or {}
        records = body.get("records", [])
        if not isinstance(records, list) or not (1 <= len(records) <= 100):
            return jsonify({"error": "INVALID_BATCH"}), 400
        for r in records:
            if any(isinstance(r.get(c), bool) or not isinstance(r.get(c), (int, float)) or not math.isfinite(float(r[c])) for c in FEATURE_COLUMNS):
                return jsonify({"error": "INVALID_ROW"}), 422
        df = pd.DataFrame(records, columns=FEATURE_COLUMNS)
        pipe = app.config["MODEL"]
        preds = [str(p) for p in pipe.predict(df)]
        return jsonify({"predictions": [{"index": i, "predicted_class": preds[i]} for i in range(len(preds))]}), 200

    return app


def run_end_to_end_csv_via_api(out_csv: Path) -> dict[str, object]:
    df = load_batch_df()
    app = build_service_app()
    server = make_server("127.0.0.1", 0, app)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    base = f"http://127.0.0.1:{server.server_port}"
    try:
        requests.get(f"{base}/health", timeout=5.0).raise_for_status()
        records = [{col: float(row[col]) for col in FEATURE_COLUMNS} for _, row in df.iterrows()]
        resp = requests.post(f"{base}/predict-batch", json={"records": records}, timeout=5.0)
        resp.raise_for_status()
        preds = [p["predicted_class"] for p in resp.json()["predictions"]]
        scored = df.copy()
        scored["predicted_species"] = preds
        scored.to_csv(out_csv, index=False)
        return {"rows_scored": len(scored), "output_exists": out_csv.exists(), "sample_preds": preds[:3]}
    finally:
        server.shutdown()
        server.server_close()


def main() -> None:
    with tempfile.TemporaryDirectory(prefix="cloudml_p40_") as tmp:
        res = run_end_to_end_csv_via_api(Path(tmp) / "api_scored_results.csv")
        print("=== P40: End-to-End API CSV Workflow ===")
        print(res)


if __name__ == "__main__":
    main()
