"""Flask-Based ML Prediction API application factory & CLI runner (Mini Project 3)."""

from __future__ import annotations

import argparse
from pathlib import Path
from flask import Flask, jsonify, request
from werkzeug.exceptions import BadRequest

from ml_utils import (
    FEATURE_COLUMNS,
    MAX_BATCH_SIZE,
    MODEL_VERSION,
    SPECIES_NAMES,
    ApiValidationError,
    load_validated_model,
    run_inference_records,
    validate_batch_payload,
    validate_single_record,
)


def create_app(
    model_path: str | Path | None = "artifacts/iris_pipeline.joblib",
    model_obj=None,
    metadata_path: str | Path | None = None,
) -> Flask:
    app = Flask(__name__)
    app.config["MAX_CONTENT_LENGTH"] = 64 * 1024  # 64 KB limit

    loaded_model, model_err = load_validated_model(
        model_path=model_path,
        model_obj=model_obj,
        metadata_path=metadata_path,
    )
    app.config["MODEL"] = loaded_model
    app.config["MODEL_ERROR"] = model_err

    def error_json(status: int, code: str, message: str, details=None):
        body = {"error_code": code, "message": message}
        if details is not None:
            body["details"] = details
        return jsonify(body), status

    @app.errorhandler(404)
    def handle_404(_err):
        return error_json(404, "NOT_FOUND", "Requested API endpoint does not exist.")

    @app.errorhandler(405)
    def handle_405(_err):
        return error_json(405, "METHOD_NOT_ALLOWED", "HTTP method is not allowed for this endpoint.")

    @app.errorhandler(413)
    def handle_413(_err):
        return error_json(413, "PAYLOAD_TOO_LARGE", "Request body exceeds 64 KB teaching limit.")

    @app.errorhandler(Exception)
    def handle_500(_err):
        return error_json(500, "INTERNAL_SERVER_ERROR", "An unexpected internal server error occurred.")

    def require_model():
        model = app.config.get("MODEL")
        if model is None:
            return None, error_json(503, "SERVICE_UNAVAILABLE", "Model artifact is not loaded; train model first.")
        return model, None

    def parse_json_body():
        if not request.is_json:
            return None, error_json(415, "UNSUPPORTED_MEDIA_TYPE", "Content-Type must be application/json.")
        try:
            body = request.get_json(silent=False)
        except BadRequest:
            return None, error_json(400, "MALFORMED_JSON", "Request body could not be parsed as valid JSON.")
        return body, None

    @app.route("/health", methods=["GET"])
    def health():
        model = app.config.get("MODEL")
        if model is None:
            return jsonify({"status": "unavailable", "model_loaded": False, "model_version": MODEL_VERSION}), 503
        return jsonify({"status": "ok", "model_loaded": True, "model_version": MODEL_VERSION}), 200

    @app.route("/model-info", methods=["GET"])
    def model_info():
        _, err = require_model()
        if err:
            return err
        return jsonify(
            {
                "model_name": "Iris StandardScaler + LogisticRegression Pipeline",
                "model_version": MODEL_VERSION,
                "expected_features": FEATURE_COLUMNS,
                "feature_units": "centimeters (0 < x <= 15)",
                "class_labels": SPECIES_NAMES,
                "max_batch_size": MAX_BATCH_SIZE,
            }
        ), 200

    @app.route("/predict", methods=["POST"])
    def predict():
        model, err = require_model()
        if err:
            return err
        body, json_err = parse_json_body()
        if json_err:
            return json_err
        try:
            clean = validate_single_record(body)
        except ApiValidationError as exc:
            return error_json(exc.status_code, exc.error_code, exc.message, exc.details)
        result = run_inference_records(model, [clean])[0]
        return jsonify(
            {
                "predicted_class": result["predicted_class"],
                "probabilities": result["probabilities"],
                "model_version": result["model_version"],
            }
        ), 200

    @app.route("/predict-batch", methods=["POST"])
    def predict_batch():
        model, err = require_model()
        if err:
            return err
        body, json_err = parse_json_body()
        if json_err:
            return json_err
        try:
            clean_records = validate_batch_payload(body, max_batch=MAX_BATCH_SIZE)
        except ApiValidationError as exc:
            return error_json(exc.status_code, exc.error_code, exc.message, exc.details)
        preds = run_inference_records(model, clean_records)
        return jsonify({"count": len(preds), "predictions": preds, "model_version": MODEL_VERSION}), 200

    return app


def main() -> None:
    parser = argparse.ArgumentParser(description="Run Mini Project 3 Flask Prediction API on localhost.")
    parser.add_argument("--model", default="artifacts/iris_pipeline.joblib")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=5000)
    args = parser.parse_args()

    app = create_app(model_path=args.model)
    app.run(host=args.host, port=args.port, debug=False)


if __name__ == "__main__":
    main()
