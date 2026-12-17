"""P32: Flask Routing, Query Parameters & Multiple GET Endpoints.

Recommended Unit 4 practical aligned with subtopics 4.2.2, 4.2.3 & 4.4.1.
"""

from __future__ import annotations

from flask import Flask, jsonify, request


def create_app() -> Flask:
    app = Flask(__name__)

    @app.route("/health", methods=["GET"])
    def health():
        return jsonify({"status": "ok", "endpoint": "/health"}), 200

    @app.route("/species/<string:name>", methods=["GET"])
    def species_info(name: str):
        known = {"setosa": 0, "versicolor": 1, "virginica": 2}
        norm = name.strip().lower()
        if norm not in known:
            return jsonify({"error": "UNKNOWN_SPECIES", "species": name}), 404
        return jsonify({"species": norm, "class_index": known[norm]}), 200

    @app.route("/units", methods=["GET"])
    def unit_query():
        unit_num = request.args.get("unit", default="4")
        return jsonify({"requested_unit": unit_num}), 200

    return app


def main() -> None:
    app = create_app()
    with app.test_client() as client:
        print("=== P32: Flask GET Routing ===")
        print("GET /health:", client.get("/health").get_json())
        print("GET /species/setosa:", client.get("/species/setosa").get_json())
        print("GET /species/unknown (status):", client.get("/species/unknown").status_code)
        print("GET /units?unit=4:", client.get("/units?unit=4").get_json())


if __name__ == "__main__":
    main()
