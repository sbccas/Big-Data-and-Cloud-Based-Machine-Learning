"""P35: Strict API Input Validation & Error Status Codes (400 / 413 / 415 / 422).

Recommended Unit 4 practical aligned with subtopics 4.2.3 & 4.4.1.
"""

from __future__ import annotations

import math
from flask import Flask, jsonify, request

FEATURE_COLUMNS = ["sepal_length_cm", "sepal_width_cm", "petal_length_cm", "petal_width_cm"]


def validate_record(body: object) -> tuple[dict[str, float] | None, tuple[dict[str, object], int] | None]:
    if not isinstance(body, dict):
        return None, ({"error": "INVALID_JSON", "message": "Expected a JSON object."}, 400)
    unexpected = [k for k in body if k not in FEATURE_COLUMNS]
    if unexpected:
        return None, ({"error": "UNEXPECTED_FIELDS", "fields": unexpected}, 400)
    missing = [c for c in FEATURE_COLUMNS if c not in body]
    if missing:
        return None, ({"error": "MISSING_FIELDS", "fields": missing}, 400)

    clean: dict[str, float] = {}
    for col in FEATURE_COLUMNS:
        val = body[col]
        if isinstance(val, bool) or not isinstance(val, (int, float)):
            return None, ({"error": "INVALID_TYPE", "field": col, "message": "Must be a JSON number (booleans rejected)."}, 400)
        fval = float(val)
        if not math.isfinite(fval) or fval <= 0.0 or fval > 15.0:
            return None, ({"error": "OUT_OF_RANGE", "field": col, "message": "Must be finite in (0, 15] cm."}, 422)
        clean[col] = fval
    return clean, None


def create_app() -> Flask:
    app = Flask(__name__)
    app.config["MAX_CONTENT_LENGTH"] = 16 * 1024  # 16 KB demonstration limit

    @app.errorhandler(413)
    def too_large(_err):
        return jsonify({"error": "PAYLOAD_TOO_LARGE", "message": "Request exceeded 16 KB limit."}), 413

    @app.route("/validate", methods=["POST"])
    def validate_endpoint():
        if not request.is_json:
            return jsonify({"error": "UNSUPPORTED_MEDIA_TYPE"}), 415
        body = request.get_json(silent=True)
        clean, err = validate_record(body)
        if err:
            payload, code = err
            return jsonify(payload), code
        return jsonify({"valid": True, "features": clean}), 200

    return app


def main() -> None:
    app = create_app()
    with app.test_client() as c:
        print("=== P35: API Validation & HTTP Status Mapping ===")
        print("Missing field:", c.post("/validate", json={"sepal_length_cm": 5.1}).status_code)
        print("Boolean spoof:", c.post("/validate", json={"sepal_length_cm": True, "sepal_width_cm": 3.5, "petal_length_cm": 1.4, "petal_width_cm": 0.2}).status_code)
        print("Negative bound:", c.post("/validate", json={"sepal_length_cm": -1.0, "sepal_width_cm": 3.5, "petal_length_cm": 1.4, "petal_width_cm": 0.2}).status_code)
        print("Valid sample:", c.post("/validate", json={"sepal_length_cm": 5.1, "sepal_width_cm": 3.5, "petal_length_cm": 1.4, "petal_width_cm": 0.2}).status_code)


if __name__ == "__main__":
    main()
