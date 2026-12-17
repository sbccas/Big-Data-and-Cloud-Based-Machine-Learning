"""P20: Reusable Model Inference Pipeline (Separate-Process Round-Trip).

Recommended Unit 2 practical aligned with subtopics 2.1.3, 2.3.1-2.3.3, 2.4.2, 2.4.3.
"""

from __future__ import annotations

import json
import subprocess
import sys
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


def load_samples_dataframe(samples_csv: str | Path = DEFAULT_SAMPLES_REL) -> pd.DataFrame:
    """Resolve CSV locally (repo, script-adjacent, or CWD) or use embedded standalone samples."""
    requested = Path(samples_csv)
    if str(samples_csv) != DEFAULT_SAMPLES_REL:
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


def run_separate_process_round_trip(
    samples_csv: str | Path = DEFAULT_SAMPLES_REL,
) -> dict[str, object]:
    """Train & save Pipeline, then load and predict in a completely fresh Python process."""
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

    samples = load_samples_dataframe(samples_csv)[FEATURE_COLUMNS]
    orig_preds = [str(c) for c in pipeline.predict(samples)]
    orig_probs = pipeline.predict_proba(samples)

    with tempfile.TemporaryDirectory(prefix="cloudml_p20_") as tmp:
        artifact = Path(tmp) / "iris_pipeline.joblib"
        resolved_csv = Path(tmp) / "samples_for_worker.csv"
        samples.to_csv(resolved_csv, index=False)
        joblib.dump(pipeline, artifact, compress=3)

        worker_code = (
            "import json, sys, joblib, pandas as pd\n"
            "# Load strictly our locally generated trusted artifact (never unpickle untrusted files)\n"
            "m = joblib.load(sys.argv[1])\n"
            "df = pd.read_csv(sys.argv[2])[json.loads(sys.argv[3])]\n"
            "print(json.dumps({'preds': m.predict(df).tolist(), 'probs': m.predict_proba(df).tolist()}))\n"
        )
        proc = subprocess.run(
            [
                sys.executable,
                "-c",
                worker_code,
                str(artifact),
                str(resolved_csv),
                json.dumps(FEATURE_COLUMNS),
            ],
            capture_output=True,
            text=True,
            check=True,
        )
        remote = json.loads(proc.stdout)
        restored_probs = np.array(remote["probs"], dtype=float)
        max_diff = float(np.max(np.abs(orig_probs - restored_probs)))

    return {
        "sample_count": len(samples),
        "labels_match": orig_preds == remote["preds"],
        "max_prob_diff": max_diff,
    }


def main() -> None:
    res = run_separate_process_round_trip()
    print("=== P20: Separate-Process Pipeline Round-Trip ===")
    print(f"Samples scored: {res['sample_count']} | Labels match: {res['labels_match']}")
    print(f"Max probability difference across processes: {res['max_prob_diff']}")


if __name__ == "__main__":
    main()
