"""P19: Understanding predict_proba() and Mapping to model.classes_.

Recommended Unit 2 practical aligned with subtopics 2.3.2 & 2.4.3.
"""

from __future__ import annotations

from pathlib import Path
import pandas as pd
from sklearn.datasets import load_iris
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.svm import LinearSVC

FEATURE_COLUMNS = [
    "sepal_length_cm",
    "sepal_width_cm",
    "petal_length_cm",
    "petal_width_cm",
]
SPECIES_NAMES = ["setosa", "versicolor", "virginica"]
DEFAULT_SAMPLES_REL = "datasets/iris_new_samples.csv"
EMBEDDED_SAMPLE_ROWS = [
    {"sample_id": "IRIS-01", "sepal_length_cm": 5.1, "sepal_width_cm": 3.5, "petal_length_cm": 1.4, "petal_width_cm": 0.2},
    {"sample_id": "IRIS-03", "sepal_length_cm": 6.0, "sepal_width_cm": 2.9, "petal_length_cm": 4.5, "petal_width_cm": 1.5},
    {"sample_id": "IRIS-05", "sepal_length_cm": 6.9, "sepal_width_cm": 3.1, "petal_length_cm": 5.4, "petal_width_cm": 2.1},
    {"sample_id": "IRIS-07", "sepal_length_cm": 6.2, "sepal_width_cm": 2.8, "petal_length_cm": 4.8, "petal_width_cm": 1.8},
]


def load_samples_dataframe(csv_path: str | Path = DEFAULT_SAMPLES_REL) -> pd.DataFrame:
    """Resolve CSV locally (repo, script-adjacent, or CWD) or use embedded standalone samples."""
    requested = Path(csv_path)
    if str(csv_path) != DEFAULT_SAMPLES_REL:
        return pd.read_csv(requested)
    for candidate in [
        requested,
        Path(__file__).resolve().parent / "datasets" / "iris_new_samples.csv",
        Path(__file__).resolve().parent / "iris_new_samples.csv",
        Path("iris_new_samples.csv"),
    ]:
        if candidate.exists():
            return pd.read_csv(candidate)
    return pd.DataFrame(EMBEDDED_SAMPLE_ROWS)


def inspect_probabilities(
    csv_path: str | Path = "datasets/iris_new_samples.csv",
) -> dict[str, object]:
    """Compare predict() vs. predict_proba() mapped to classes_ and check LinearSVC."""
    iris = load_iris(as_frame=False)
    X = pd.DataFrame(iris.data, columns=FEATURE_COLUMNS)
    y = pd.Series([SPECIES_NAMES[idx] for idx in iris.target])
    X_train, _, y_train, _ = train_test_split(
        X, y, test_size=0.2, stratify=y, random_state=42
    )

    pipe = Pipeline(
        [
            ("scaler", StandardScaler()),
            ("classifier", LogisticRegression(max_iter=500, random_state=42)),
        ]
    )
    pipe.fit(X_train, y_train)

    samples = load_samples_dataframe(csv_path)[FEATURE_COLUMNS]
    preds = pipe.predict(samples)
    probs = pipe.predict_proba(samples)
    classes = [str(c) for c in pipe.classes_]

    svc = LinearSVC(random_state=42)
    svc.fit(X_train, y_train)

    rows = []
    for idx in range(len(samples)):
        prob_dict = {cls: round(float(probs[idx, j]), 4) for j, cls in enumerate(classes)}
        rows.append({"row": idx, "predicted": str(preds[idx]), "probabilities": prob_dict})

    return {
        "classes": classes,
        "rows": rows,
        "linear_svc_has_predict_proba": hasattr(svc, "predict_proba"),
    }


def main() -> None:
    res = inspect_probabilities()
    print("=== P19: predict() vs. predict_proba() & model.classes_ ===")
    print("model.classes_:", res["classes"])
    for r in res["rows"][:7]:  # type: ignore[index]
        print(f"Row {r['row']}: predict={r['predicted']} | probs={r['probabilities']}")
    print("LinearSVC supports predict_proba():", res["linear_svc_has_predict_proba"])


if __name__ == "__main__":
    main()
