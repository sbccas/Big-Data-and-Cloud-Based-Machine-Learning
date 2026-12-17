"""P34: Handling POST Requests and Parsing JSON Bodies with Flask request.

Recommended Unit 4 practical aligned with subtopics 4.2.3 & 4.4.1.
"""

from __future__ import annotations

from flask import Flask, jsonify, request


def create_app() -> Flask:
    app = Flask(__name__)

    @app.route("/inspect-payload", methods=["POST"])
    def inspect_payload():
        if not request.is_json:
            return jsonify({"error": "UNSUPPORTED_MEDIA_TYPE", "message": "Content-Type must be application/json"}), 415
        body = request.get_json(silent=True)
        if not isinstance(body, dict):
            return jsonify({"error": "INVALID_JSON", "message": "JSON object body expected"}), 400
        return jsonify({"received_keys": sorted(body.keys()), "payload": body}), 200

    return app


def main() -> None:
    app = create_app()
    with app.test_client() as client:
        r_ok = client.post(
            "/inspect-payload",
            json={"sepal_length_cm": 5.1, "sepal_width_cm": 3.5, "petal_length_cm": 1.4, "petal_width_cm": 0.2},
        )
        r_text = client.post("/inspect-payload", data="plain text", content_type="text/plain")
        print("=== P34: POST JSON Request Handling ===")
        print("Valid POST status:", r_ok.status_code, r_ok.get_json())
        print("Non-JSON status:", r_text.status_code, r_text.get_json())


if __name__ == "__main__":
    main()
