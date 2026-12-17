"""P30: Storing Enriched Prediction Results Safely via DataFrame.to_csv().

Recommended Unit 3 practical aligned with subtopics 3.3.3, 3.4.1 & 3.4.3.
"""

from __future__ import annotations

import os
import tempfile
from pathlib import Path
import numpy as np
import pandas as pd
from sklearn.datasets import load_iris
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

FEATURE_COLUMNS = ["sepal_length_cm", "sepal_width_cm", "petal_length_cm", "petal_width_cm"]
SPECIES_NAMES = ["setosa", "versicolor", "virginica"]


def export_prediction_csv(out_path: str | Path) -> dict[str, object]:
    iris = load_iris()
    X = pd.DataFrame(iris.data, columns=FEATURE_COLUMNS)
    y = pd.Series([SPECIES_NAMES[i] for i in iris.target])
    X_train, X_test, y_train, _ = train_test_split(X, y, test_size=0.2, stratify=y, random_state=42)
    pipe = Pipeline([("scaler", StandardScaler()), ("classifier", LogisticRegression(max_iter=500, random_state=42))]).fit(X_train, y_train)

    out_df = X_test.head(10).copy()
    out_df.insert(0, "record_id", [f"TST-{i + 1:04d}" for i in range(len(out_df))])
    out_df["predicted_species"] = [str(p) for p in pipe.predict(out_df[FEATURE_COLUMNS])]
    probs = pipe.predict_proba(out_df[FEATURE_COLUMNS])
    for col_idx, cls_name in enumerate(pipe.classes_):
        out_df[f"prob_{cls_name}"] = np.round(probs[:, col_idx], 4)
    out_df["model_version"] = "iris-logreg-v1.0.0"

    target = Path(out_path)
    target.parent.mkdir(parents=True, exist_ok=True)
    tmp_file = target.with_suffix(".tmp.csv")
    out_df.to_csv(tmp_file, index=False)
    os.replace(tmp_file, target)

    return {"output_csv": str(target), "rows": len(out_df), "columns": list(out_df.columns)}


def main() -> None:
    with tempfile.TemporaryDirectory(prefix="cloudml_p30_") as tmp:
        res = export_prediction_csv(Path(tmp) / "iris_predictions.csv")
        print("=== P30: Exporting Prediction Results Atomically ===")
        print(res)


if __name__ == "__main__":
    main()
