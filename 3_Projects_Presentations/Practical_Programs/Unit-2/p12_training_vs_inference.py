"""P12: Understanding Training vs. Inference in Scikit-learn.

Recommended Unit 2 practical aligned with subtopics 2.1.2 & 2.1.3.
"""

from __future__ import annotations

import pandas as pd
from sklearn.datasets import load_iris
from sklearn.exceptions import NotFittedError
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


def demonstrate_training_vs_inference() -> dict[str, object]:
    """Show unfitted NotFittedError vs. fitted pipeline inference on new unlabeled inputs."""
    unfitted = LogisticRegression()
    new_sample = pd.DataFrame([[5.1, 3.5, 1.4, 0.2]], columns=FEATURE_COLUMNS)

    not_fitted_caught = False
    try:
        unfitted.predict(new_sample)
    except NotFittedError:
        not_fitted_caught = True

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
    predicted_label = str(pipeline.predict(new_sample)[0])
    return {
        "not_fitted_caught": not_fitted_caught,
        "predicted_label": predicted_label,
    }


def main() -> None:
    res = demonstrate_training_vs_inference()
    print("=== P12: Training vs. Inference ===")
    print("Unfitted predict() raised NotFittedError:", res["not_fitted_caught"])
    print("Fitted pipeline inference on [5.1, 3.5, 1.4, 0.2]:", res["predicted_label"])


if __name__ == "__main__":
    main()
