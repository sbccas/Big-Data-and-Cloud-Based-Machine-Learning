"""P26: Feature Scaling Using StandardScaler().transform() Without Refitting.

Recommended Unit 3 practical aligned with subtopics 3.2.2 & 3.4.2.
"""

from __future__ import annotations

import numpy as np
import pandas as pd
from sklearn.datasets import load_iris
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler

FEATURE_COLUMNS = ["sepal_length_cm", "sepal_width_cm", "petal_length_cm", "petal_width_cm"]


def demonstrate_standard_scaler() -> dict[str, object]:
    iris = load_iris()
    X = pd.DataFrame(iris.data, columns=FEATURE_COLUMNS)
    X_train, _ = train_test_split(X, test_size=0.2, stratify=iris.target, random_state=42)

    fitted_scaler = StandardScaler().fit(X_train)
    single_row = pd.DataFrame([[6.2, 2.8, 4.8, 1.8]], columns=FEATURE_COLUMNS)

    correct_z = fitted_scaler.transform(single_row)[0]
    wrong_refit_z = StandardScaler().fit_transform(single_row)[0]

    # Zero-variance safety: constant column yields scale_ = 1.0 instead of 0/0 NaN
    const_scaler = StandardScaler().fit(np.array([[3.0, 1.0], [3.0, 5.0]]))

    return {
        "mean_": [round(float(v), 4) for v in fitted_scaler.mean_],
        "scale_": [round(float(v), 4) for v in fitted_scaler.scale_],
        "correct_transform_z": [round(float(v), 4) for v in correct_z],
        "wrong_refit_z": [round(float(v), 4) for v in wrong_refit_z],
        "zero_variance_scale_guard": [float(v) for v in const_scaler.scale_],
    }


def main() -> None:
    res = demonstrate_standard_scaler()
    print("=== P26: StandardScaler().transform() vs. Incorrect Refit ===")
    print("Training mean_:           ", res["mean_"])
    print("Training scale_:          ", res["scale_"])
    print("Correct transform(IRIS07):", res["correct_transform_z"])
    print("Wrong fit_transform(1row):", res["wrong_refit_z"])
    print("Zero-variance scale_ guard:", res["zero_variance_scale_guard"])


if __name__ == "__main__":
    main()
