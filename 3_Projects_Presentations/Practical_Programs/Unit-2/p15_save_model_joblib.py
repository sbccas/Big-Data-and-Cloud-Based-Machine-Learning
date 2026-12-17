"""P15: Saving a Model Using Joblib (joblib.dump).

Recommended Unit 2 practical aligned with subtopics 2.2.1, 2.2.3, 2.3.1, 2.4.2.
"""

from __future__ import annotations

import tempfile
from pathlib import Path
import joblib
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


def save_iris_joblib_variants(output_dir: str | Path) -> dict[str, object]:
    """Train Iris pipeline and save with joblib.dump() (uncompressed vs compress=3)."""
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
    raw_path = out_dir / "iris_raw.joblib"
    gz_path = out_dir / "iris_compressed.joblib"

    joblib.dump(pipeline, raw_path, compress=0)
    joblib.dump(pipeline, gz_path, compress=3)

    return {
        "raw_path": str(raw_path),
        "raw_bytes": raw_path.stat().st_size,
        "compressed_path": str(gz_path),
        "compressed_bytes": gz_path.stat().st_size,
    }


def main() -> None:
    with tempfile.TemporaryDirectory(prefix="cloudml_p15_") as tmp:
        info = save_iris_joblib_variants(tmp)
        print("=== P15: Saving Model with joblib.dump() ===")
        print(f"Uncompressed (compress=0): {info['raw_bytes']} bytes")
        print(f"Compressed   (compress=3): {info['compressed_bytes']} bytes")


if __name__ == "__main__":
    main()
