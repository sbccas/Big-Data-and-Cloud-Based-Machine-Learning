"""P13: Saving a Trained Model Using Pickle (pickle.dump).

Recommended Unit 2 practical aligned with subtopics 2.2.1, 2.2.2, 2.3.1, 2.4.1.
"""

from __future__ import annotations

import json
import pickle
import tempfile
from pathlib import Path

import pandas as pd
from sklearn.datasets import load_iris
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

FEATURE_COLUMNS = [
    "sepal_length_cm",
    "sepal_width_cm",
    "petal_length_cm",
    "petal_width_cm",
]
SPECIES_NAMES = ["setosa", "versicolor", "virginica"]


def save_iris_pickle_artifact(output_dir: str | Path) -> dict[str, object]:
    """Train Iris pipeline and serialize with pickle.dump() in binary 'wb' mode."""
    iris = load_iris(as_frame=False)
    X = pd.DataFrame(iris.data, columns=FEATURE_COLUMNS)
    y = pd.Series([SPECIES_NAMES[idx] for idx in iris.target])
    X_train, _, y_train, _ = train_test_split(
        X, y, test_size=0.2, stratify=y, random_state=42
    )

    pipeline = Pipeline(
        [
            ("scaler", StandardScaler()),
            ("classifier", LogisticRegression(max_iter=500, random_state=42)),
        ]
    )
    pipeline.fit(X_train, y_train)

    out_dir = Path(output_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    pkl_path = out_dir / "iris_pipeline.pkl"
    with open(pkl_path, "wb") as fh:
        pickle.dump(pipeline, fh, protocol=pickle.HIGHEST_PROTOCOL)

    meta_path = out_dir / "iris_pipeline_meta.json"
    meta_path.write_text(
        json.dumps(
            {
                "serializer": "pickle",
                "protocol": pickle.HIGHEST_PROTOCOL,
                "features": FEATURE_COLUMNS,
                "classes": [str(c) for c in pipeline.classes_],
            },
            indent=2,
        ),
        encoding="utf-8",
    )

    return {
        "pkl_path": str(pkl_path),
        "size_bytes": pkl_path.stat().st_size,
        "meta_path": str(meta_path),
    }


def main() -> None:
    with tempfile.TemporaryDirectory(prefix="cloudml_p13_") as tmp:
        info = save_iris_pickle_artifact(tmp)
        print("=== P13: Saving Model with pickle.dump() ===")
        print(f"Saved trusted artifact: {info['pkl_path']} ({info['size_bytes']} bytes)")


if __name__ == "__main__":
    main()
