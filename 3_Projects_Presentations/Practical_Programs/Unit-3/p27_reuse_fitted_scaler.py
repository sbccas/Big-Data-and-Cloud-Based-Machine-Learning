"""P27: Saving and Reusing a Previously Fitted StandardScaler Artifact.

Recommended Unit 3 practical aligned with subtopics 3.2.2, 3.3.1 & 3.4.2.
"""

from __future__ import annotations

import tempfile
from pathlib import Path
import joblib
import numpy as np
import pandas as pd
from sklearn.datasets import load_iris
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler

FEATURE_COLUMNS = ["sepal_length_cm", "sepal_width_cm", "petal_length_cm", "petal_width_cm"]


def reuse_persisted_scaler() -> dict[str, object]:
    iris = load_iris()
    X = pd.DataFrame(iris.data, columns=FEATURE_COLUMNS)
    X_train, X_test = train_test_split(X, test_size=0.2, stratify=iris.target, random_state=42)

    scaler = StandardScaler().fit(X_train)
    expected = scaler.transform(X_test.head(5))

    with tempfile.TemporaryDirectory(prefix="cloudml_p27_") as tmp:
        artifact = Path(tmp) / "fitted_scaler.joblib"
        joblib.dump(scaler, artifact)
        restored = joblib.load(artifact)  # Trusted locally generated artifact only
        actual = restored.transform(X_test.head(5))

    max_diff = float(np.max(np.abs(expected - actual)))
    return {
        "rows_transformed": int(len(actual)),
        "max_diff": max_diff,
        "first_scaled_row": [round(float(x), 4) for x in actual[0]],
    }


def main() -> None:
    res = reuse_persisted_scaler()
    print("=== P27: Reusing a Saved StandardScaler Artifact ===")
    print(res)


if __name__ == "__main__":
    main()
