"""P31: Creating a Basic Flask Application (with Non-Blocking test_client Verification).

Recommended Unit 4 practical aligned with subtopics 4.2.1, 4.2.2, 4.4.1 & 4.4.3.
"""

from __future__ import annotations

import argparse
from flask import Flask, jsonify


def create_app() -> Flask:
    app = Flask(__name__)

    @app.route("/", methods=["GET"])
    def home():
        return jsonify(
            {
                "service": "CloudML Lab Basic Flask API",
                "subject": "603 - Big Data and Cloud-Based Machine Learning",
                "status": "ready",
            }
        ), 200

    return app


def verify_with_test_client() -> dict[str, object]:
    app = create_app()
    with app.test_client() as client:
        resp = client.get("/")
        return {"status_code": resp.status_code, "json": resp.get_json()}


def main() -> None:
    parser = argparse.ArgumentParser(description="Basic Flask ML welcome service.")
    parser.add_argument("--serve", action="store_true", help="Start blocking localhost server (127.0.0.1:5000)")
    args = parser.parse_args()

    print("=== P31: Basic Flask() Application ===")
    print("test_client() GET /:", verify_with_test_client())
    if args.serve:
        create_app().run(host="127.0.0.1", port=5000, debug=False)


if __name__ == "__main__":
    main()
