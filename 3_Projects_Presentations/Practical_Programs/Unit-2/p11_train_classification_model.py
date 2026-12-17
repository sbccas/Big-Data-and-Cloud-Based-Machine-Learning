"""P11: Training a Classification Model on the Iris Dataset.

Recommended Unit 2 practical aligned with subtopics 2.1.1, 2.1.2, 2.3.1.
"""

from __future__ import annotations

import pandas as pd
from sklearn.datasets import load_iris
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, classification_report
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


def train_and_evaluate(random_state: int = 42) -> dict[str, object]:
    """Load Iris data, run stratified 80/20 split, fit Pipeline, and evaluate."""
    iris = load_iris(as_frame=False)
    X = pd.DataFrame(iris.data, columns=FEATURE_COLUMNS)
    y = pd.Series([SPECIES_NAMES[idx] for idx in iris.target], name="species")

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, stratify=y, random_state=random_state
    )

    pipeline = Pipeline(
        [
            ("scaler", StandardScaler()),
            ("classifier", LogisticRegression(max_iter=500, random_state=random_state)),
        ]
    )
    pipeline.fit(X_train, y_train)
    y_pred = pipeline.predict(X_test)
    acc = round(float(accuracy_score(y_test, y_pred)), 4)

    return {
        "train_rows": len(X_train),
        "test_rows": len(X_test),
        "accuracy": acc,
        "classes": list(pipeline.classes_),
        "report": classification_report(y_test, y_pred),
        "pipeline": pipeline,
    }


def main() -> None:
    result = train_and_evaluate()
    print("=== P11: Training a Classification Model ===")
    print(f"Train rows: {result['train_rows']} | Test rows: {result['test_rows']}")
    print(f"Test Accuracy: {result['accuracy']}")
    print(f"Model Classes: {result['classes']}")
    print(result["report"])


if __name__ == "__main__":
    main()
