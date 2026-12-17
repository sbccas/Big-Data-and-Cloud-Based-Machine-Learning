"""P33: Returning Safe JSON Responses with jsonify() & NumPy Type Conversion.

Recommended Unit 4 practical aligned with subtopics 4.2.3 & 4.4.1.
"""

from __future__ import annotations

import numpy as np
from flask import Flask, jsonify


def create_app() -> Flask:
    app = Flask(__name__)

    @app.route("/sample-scores", methods=["GET"])
    def sample_scores():
        # Convert NumPy arrays/scalars explicitly to native Python floats/lists before jsonify()
        probs_np = np.array([0.980813, 0.019187, 0.0], dtype=np.float64)
        classes = ["setosa", "versicolor", "virginica"]
        payload = {
            "predicted_class": str(classes[int(np.argmax(probs_np))]),
            "probabilities": {str(c): float(probs_np[i]) for i, c in enumerate(classes)},
            "top_score": float(np.max(probs_np)),
        }
        return jsonify(payload), 200

    return app


def main() -> None:
    app = create_app()
    with app.test_client() as client:
        r = client.get("/sample-scores")
        print("=== P33: Safe jsonify() Serialization ===")
        print("Status:", r.status_code, "| Content-Type:", r.content_type)
        print("Body:", r.get_json())


if __name__ == "__main__":
    main()
