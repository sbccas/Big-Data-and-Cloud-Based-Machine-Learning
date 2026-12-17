"""P29: Chunk-Based Batch Prediction with Row Order & Full-Inference Parity.

Recommended Unit 3 practical aligned with subtopics 3.3.2, 3.4.1 & 3.4.3.
"""

from __future__ import annotations

import os
import tempfile
from pathlib import Path
import joblib
import numpy as np
import pandas as pd
from sklearn.datasets import load_iris
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

FEATURE_COLUMNS = ["sepal_length_cm", "sepal_width_cm", "petal_length_cm", "petal_width_cm"]
SPECIES_NAMES = ["setosa", "versicolor", "virginica"]


def run_chunked_parity_demo(chunksize: int = 250) -> dict[str, object]:
    iris = load_iris()
    X = pd.DataFrame(iris.data, columns=FEATURE_COLUMNS)
    y = pd.Series([SPECIES_NAMES[i] for i in iris.target])
    X_train, _, y_train, _ = train_test_split(X, y, test_size=0.2, stratify=y, random_state=42)
    pipe = Pipeline([("scaler", StandardScaler()), ("classifier", LogisticRegression(max_iter=500, random_state=42))]).fit(X_train, y_train)

    with tempfile.TemporaryDirectory(prefix="cloudml_p29_") as tmp:
        tmp_dir = Path(tmp)
        model_path = tmp_dir / "iris.joblib"
        joblib.dump(pipe, model_path, compress=3)
        # Load strictly trusted locally generated artifact (never deserialize untrusted binaries)
        restored = joblib.load(model_path)

        in_csv = None
        for cand in [
            Path("datasets/iris_cloud_batch_1000.csv"),
            Path(__file__).resolve().parent / "datasets" / "iris_cloud_batch_1000.csv",
        ]:
            if cand.exists():
                in_csv = cand
                break
        if in_csv is None:
            in_csv = tmp_dir / "synthetic_1000.csv"
            rng = np.random.default_rng(42)
            df_gen = pd.DataFrame(np.round(rng.uniform(0.3, 7.5, size=(1000, 4)), 2), columns=FEATURE_COLUMNS)
            df_gen.insert(0, "record_id", [f"REC-{i + 1:06d}" for i in range(1000)])
            df_gen.to_csv(in_csv, index=False)

        out_csv = tmp_dir / "chunked_predictions.csv"
        staging = tmp_dir / "chunked_staging.csv"
        chunks = 0
        for idx, chunk in enumerate(pd.read_csv(in_csv, chunksize=chunksize)):
            chunks += 1
            scored = chunk.copy()
            scored["predicted_species"] = restored.predict(chunk[FEATURE_COLUMNS])
            scored.to_csv(staging, mode="w" if idx == 0 else "a", header=(idx == 0), index=False)
        os.replace(staging, out_csv)

        chunked_df = pd.read_csv(out_csv)
        direct_df = pd.read_csv(in_csv)
        direct_preds = pd.Series([str(x) for x in restored.predict(direct_df[FEATURE_COLUMNS])])
        parity = bool((chunked_df["predicted_species"] == direct_preds).all())
        order_preserved = bool((chunked_df["record_id"] == direct_df["record_id"]).all())

        return {
            "chunks_processed": chunks,
            "rows_processed": int(len(chunked_df)),
            "parity_matches_direct": parity,
            "row_order_preserved": order_preserved,
        }


def main() -> None:
    res = run_chunked_parity_demo()
    print("=== P29: Chunk-Based Batch Prediction Parity ===")
    print(res)


if __name__ == "__main__":
    main()
