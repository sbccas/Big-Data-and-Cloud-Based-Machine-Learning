"""Capstone Stage 5: Unified Flask REST API & Local Teaching UI."""

from __future__ import annotations

import argparse
from pathlib import Path
from flask import Flask, jsonify, render_template, request
from werkzeug.exceptions import BadRequest

from service_core import (
    FEATURE_COLUMNS,
    MAX_BATCH_RECORDS,
    MODEL_VERSION,
    SPECIES_NAMES,
    CapstoneValidationError,
    load_validated_api_model,
    score_api_records,
    validate_api_batch,
    validate_api_record,
)


def create_capstone_app(
    model_path: str | Path | None = "artifacts/iris_pipeline.joblib",
    model_obj=None,
    metadata_path: str | Path | None = None,
) -> Flask:
    template_dir = Path(__file__).resolve().parent / "templates"
    app = Flask(__name__, template_folder=str(template_dir))
    app.config["MAX_CONTENT_LENGTH"] = 64 * 1024  # 64 KB limit

    loaded, model_err = load_validated_api_model(
        model_path=model_path,
        model_obj=model_obj,
        metadata_path=metadata_path,
    )
    app.config["MODEL"] = loaded
    app.config["MODEL_ERROR"] = model_err

    def err_resp(status: int, code: str, message: str, details=None):
        payload = {"error_code": code, "message": message}
        if details is not None:
            payload["details"] = details
        return jsonify(payload), status

    @app.errorhandler(404)
    def on_404(_e):
        return err_resp(404, "NOT_FOUND", "Endpoint not found.")

    @app.errorhandler(405)
    def on_405(_e):
        return err_resp(405, "METHOD_NOT_ALLOWED", "HTTP method not supported on this route.")

    @app.errorhandler(413)
    def on_413(_e):
        return err_resp(413, "PAYLOAD_TOO_LARGE", "Payload exceeded 64 KB teaching cap.")

    @app.errorhandler(Exception)
    def on_500(_e):
        return err_resp(500, "INTERNAL_SERVER_ERROR", "Internal error encountered.")

    def active_model():
        m = app.config.get("MODEL")
        if m is None:
            return None, err_resp(503, "SERVICE_UNAVAILABLE", "Model artifact not loaded.")
        return m, None

    def read_json():
        if not request.is_json:
            return None, err_resp(415, "UNSUPPORTED_MEDIA_TYPE", "Use Content-Type: application/json.")
        try:
            return request.get_json(silent=False), None
        except BadRequest:
            return None, err_resp(400, "MALFORMED_JSON", "Invalid JSON body.")

    @app.route("/", methods=["GET"])
    def ui_home():
        return render_template(
            "index.html",
            model_loaded=app.config.get("MODEL") is not None,
            model_version=MODEL_VERSION,
        )

    @app.route("/health", methods=["GET"])
    def health():
        if app.config.get("MODEL") is None:
            return jsonify({"status": "unavailable", "model_loaded": False, "model_version": MODEL_VERSION}), 503
        return jsonify({"status": "ok", "model_loaded": True, "model_version": MODEL_VERSION}), 200

    @app.route("/model-info", methods=["GET"])
    def model_info():
        _, err = active_model()
        if err:
            return err
        return jsonify(
            {
                "service": "Cloud-Based ML Prediction Service (Capstone)",
                "model_version": MODEL_VERSION,
                "expected_features": FEATURE_COLUMNS,
                "feature_units": "centimeters (0 < x <= 15)",
                "class_labels": SPECIES_NAMES,
                "max_batch_size": MAX_BATCH_RECORDS,
            }
        ), 200

    @app.route("/predict", methods=["POST"])
    def predict():
        m, err = active_model()
        if err:
            return err
        body, jerr = read_json()
        if jerr:
            return jerr
        try:
            rec = validate_api_record(body)
        except CapstoneValidationError as exc:
            return err_resp(exc.status_code, exc.error_code, exc.message, exc.details)
        res = score_api_records(m, [rec])[0]
        return jsonify(
            {
                "predicted_class": res["predicted_class"],
                "probabilities": res["probabilities"],
                "model_version": res["model_version"],
            }
        ), 200

    @app.route("/predict-batch", methods=["POST"])
    def predict_batch():
        m, err = active_model()
        if err:
            return err
        body, jerr = read_json()
        if jerr:
            return jerr
        try:
            recs = validate_api_batch(body, max_records=MAX_BATCH_RECORDS)
        except CapstoneValidationError as exc:
            return err_resp(exc.status_code, exc.error_code, exc.message, exc.details)
        preds = score_api_records(m, recs)
        return jsonify({"count": len(preds), "predictions": preds, "model_version": MODEL_VERSION}), 200

    return app


def main() -> None:
    parser = argparse.ArgumentParser(description="Start Capstone Flask API on localhost.")
    parser.add_argument("--model", default="artifacts/iris_pipeline.joblib")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=5050)
    args = parser.parse_args()
    app = create_capstone_app(model_path=args.model)
    app.run(host=args.host, port=args.port, debug=False)


if __name__ == "__main__":
    main()
