"""Generate the four Unit 2 Jupyter/Colab notebooks cleanly using nbformat."""

from __future__ import annotations

from pathlib import Path
import nbformat as nbf


OUT_DIR = Path("notebooks/Unit-2")
OUT_DIR.mkdir(parents=True, exist_ok=True)


def make_nb(cells: list[nbf.NotebookNode]) -> nbf.NotebookNode:
    nb = nbf.v4.new_notebook(cells=cells)
    nb["metadata"]["kernelspec"] = {
        "display_name": "Python 3",
        "language": "python",
        "name": "python3",
    }
    nb["metadata"]["language_info"] = {"name": "python", "version": "3.10+"}
    return nb


def setup_cell() -> nbf.NotebookNode:
    return nbf.v4.new_code_cell(
        """# Environment Check (Runs cleanly in both local Jupyter and Google Colab)
import sys
import joblib
import numpy as np
import pandas as pd
import sklearn

print("Python:", sys.version.split()[0])
print("scikit-learn:", sklearn.__version__)
print("pandas:", pd.__version__)
print("joblib:", joblib.__version__)"""
    )


def build_nb05() -> None:
    cells = [
        nbf.v4.new_markdown_cell(
            "# NB05 — ML Model Training and Deployment Workflow\n\n"
            "**Subject 603 — Big Data and Cloud-Based Machine Learning (Unit 2: 2.1.1 – 2.1.3)**\n\n"
            "Walk through dataset preparation, stratified splitting, `Pipeline(StandardScaler + LogisticRegression)` training, evaluation, and inference on unseen records."
        ),
        setup_cell(),
        nbf.v4.new_markdown_cell("## 1. Load Iris Dataset & Perform Stratified Train/Test Split"),
        nbf.v4.new_code_cell(
            """from sklearn.datasets import load_iris
from sklearn.model_selection import train_test_split

FEATURE_COLUMNS = ["sepal_length_cm", "sepal_width_cm", "petal_length_cm", "petal_width_cm"]
SPECIES = ["setosa", "versicolor", "virginica"]

iris = load_iris(as_frame=False)
X = pd.DataFrame(iris.data, columns=FEATURE_COLUMNS)
y = pd.Series([SPECIES[i] for i in iris.target], name="species")

X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, stratify=y, random_state=42
)
print("Train shape:", X_train.shape, "| Test shape:", X_test.shape)"""
        ),
        nbf.v4.new_markdown_cell("## 2. Fit Pipeline & Evaluate Held-Out Test Set"),
        nbf.v4.new_code_cell(
            """from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, confusion_matrix
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

pipeline = Pipeline([
    ("scaler", StandardScaler()),
    ("classifier", LogisticRegression(max_iter=500, random_state=42)),
])
pipeline.fit(X_train, y_train)
y_pred = pipeline.predict(X_test)

print("Test Accuracy:", round(float(accuracy_score(y_test, y_pred)), 4))
pd.DataFrame(
    confusion_matrix(y_test, y_pred, labels=pipeline.classes_),
    index=[f"true_{c}" for c in pipeline.classes_],
    columns=[f"pred_{c}" for c in pipeline.classes_],
)"""
        ),
        nbf.v4.new_markdown_cell("## 3. Inference on Unseen Flower Measurements (Deployment Simulation)"),
        nbf.v4.new_code_cell(
            """new_samples = pd.DataFrame([
    [5.1, 3.5, 1.4, 0.2],
    [6.0, 2.9, 4.5, 1.5],
    [6.9, 3.1, 5.4, 2.1],
], columns=FEATURE_COLUMNS)

new_samples["predicted_species"] = pipeline.predict(new_samples)
new_samples"""
        ),
        nbf.v4.new_markdown_cell(
            "## 4. Student Exercise\n"
            "Try swapping `test_size=0.3` with `random_state=42` and observe how the confusion matrix and test accuracy change."
        ),
    ]
    nbf.write(make_nb(cells), OUT_DIR / "05_ML_Model_Training_and_Deployment_Workflow.ipynb")


def build_nb06() -> None:
    cells = [
        nbf.v4.new_markdown_cell(
            "# NB06 — Model Serialization Using Pickle\n\n"
            "**Subject 603 — Big Data and Cloud-Based Machine Learning (Unit 2: 2.2.1, 2.2.2, 2.4.1)**\n\n"
            "**Security Reminder:** `pickle.load()` can execute arbitrary code when loading untrusted data. Only deserialize `.pkl` files generated locally by trusted code."
        ),
        setup_cell(),
        nbf.v4.new_markdown_cell("## 1. Train & Serialize Trusted Pipeline via `pickle.dump()`"),
        nbf.v4.new_code_cell(
            """import pickle
import tempfile
from pathlib import Path
from sklearn.datasets import load_iris
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

FEATURE_COLUMNS = ["sepal_length_cm", "sepal_width_cm", "petal_length_cm", "petal_width_cm"]
SPECIES = ["setosa", "versicolor", "virginica"]

iris = load_iris(as_frame=False)
X = pd.DataFrame(iris.data, columns=FEATURE_COLUMNS)
y = pd.Series([SPECIES[i] for i in iris.target])
X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, stratify=y, random_state=42)

pipeline = Pipeline([("scaler", StandardScaler()), ("classifier", LogisticRegression(max_iter=500, random_state=42))])
pipeline.fit(X_train, y_train)

tmp_dir = Path(tempfile.mkdtemp(prefix="nb06_pickle_"))
pkl_path = tmp_dir / "iris_trusted.pkl"

with open(pkl_path, "wb") as fh:
    pickle.dump(pipeline, fh, protocol=pickle.HIGHEST_PROTOCOL)

print("Saved trusted artifact:", pkl_path.name, "| Size (bytes):", pkl_path.stat().st_size)"""
        ),
        nbf.v4.new_markdown_cell("## 2. Restore with `pickle.load()` (`'rb'`) & Verify Output Parity"),
        nbf.v4.new_code_cell(
            """with open(pkl_path, "rb") as fh:
    restored = pickle.load(fh)  # Trusted local artifact created above

orig_probs = pipeline.predict_proba(X_test)
rest_probs = restored.predict_proba(X_test)
max_diff = float(np.max(np.abs(orig_probs - rest_probs)))

print("Labels identical:", list(pipeline.predict(X_test)) == list(restored.predict(X_test)))
print("Max probability difference:", max_diff)"""
        ),
        nbf.v4.new_markdown_cell(
            "## 3. Student Exercise\n"
            "Save the pipeline with `protocol=3` vs. `pickle.HIGHEST_PROTOCOL` inside `tmp_dir` and compare file sizes."
        ),
    ]
    nbf.write(make_nb(cells), OUT_DIR / "06_Model_Serialization_using_Pickle.ipynb")


def build_nb07() -> None:
    cells = [
        nbf.v4.new_markdown_cell(
            "# NB07 — Model Serialization Using Joblib\n\n"
            "**Subject 603 — Big Data and Cloud-Based Machine Learning (Unit 2: 2.2.3, 2.4.2)**\n\n"
            "Explore `joblib.dump()`, `joblib.load()`, zlib compression levels, and measured comparison with Pickle. Remember: neither tool is universally faster or smaller on every payload, and both require trusted sources."
        ),
        setup_cell(),
        nbf.v4.new_markdown_cell("## 1. Save Uncompressed & Compressed Joblib Artifacts + Compare with Pickle"),
        nbf.v4.new_code_cell(
            """import pickle
import tempfile
from pathlib import Path
from sklearn.datasets import load_iris
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

FEATURE_COLUMNS = ["sepal_length_cm", "sepal_width_cm", "petal_length_cm", "petal_width_cm"]
iris = load_iris(as_frame=False)
X = pd.DataFrame(iris.data, columns=FEATURE_COLUMNS)
X_train, X_test, y_train, y_test = train_test_split(X, iris.target, test_size=0.2, stratify=iris.target, random_state=42)

pipeline = Pipeline([("scaler", StandardScaler()), ("clf", LogisticRegression(max_iter=500, random_state=42))])
pipeline.fit(X_train, y_train)

tmp_dir = Path(tempfile.mkdtemp(prefix="nb07_joblib_"))
pkl_path = tmp_dir / "model.pkl"
jbl_raw = tmp_dir / "model_raw.joblib"
jbl_gz3 = tmp_dir / "model_gz3.joblib"

with open(pkl_path, "wb") as fh:
    pickle.dump(pipeline, fh, protocol=pickle.HIGHEST_PROTOCOL)
joblib.dump(pipeline, jbl_raw, compress=0)
joblib.dump(pipeline, jbl_gz3, compress=3)

pd.DataFrame([
    {"Format": "Pickle (HIGHEST_PROTOCOL)", "Bytes": pkl_path.stat().st_size},
    {"Format": "Joblib (compress=0)", "Bytes": jbl_raw.stat().st_size},
    {"Format": "Joblib (compress=3)", "Bytes": jbl_gz3.stat().st_size},
])"""
        ),
        nbf.v4.new_markdown_cell("## 2. Restore Compressed Joblib Artifact & Verify Parity"),
        nbf.v4.new_code_cell(
            """restored_gz = joblib.load(jbl_gz3)
diff = float(np.max(np.abs(pipeline.predict_proba(X_test) - restored_gz.predict_proba(X_test))))
print("Restored class labels:", list(restored_gz.classes_))
print("Max probability difference:", diff)"""
        ),
        nbf.v4.new_markdown_cell(
            "## 3. Student Exercise\n"
            "Create a larger `RandomForestClassifier(n_estimators=100, random_state=42)` and measure how `compress=0` vs. `compress=3` affects file size compared to Logistic Regression."
        ),
    ]
    nbf.write(make_nb(cells), OUT_DIR / "07_Model_Serialization_using_Joblib.ipynb")


def build_nb08() -> None:
    cells = [
        nbf.v4.new_markdown_cell(
            "# NB08 — Prediction and Probability Using Deployed Models\n\n"
            "**Subject 603 — Big Data and Cloud-Based Machine Learning (Unit 2: 2.3.2, 2.3.3, 2.4.3)**\n\n"
            "Practice input schema validation, `predict()`, `predict_proba()`, `model.classes_` mapping, boundary-case inspection, and estimator availability checks."
        ),
        setup_cell(),
        nbf.v4.new_markdown_cell("## 1. Train & Save Reusable Pipeline"),
        nbf.v4.new_code_cell(
            """import tempfile
from pathlib import Path
from sklearn.datasets import load_iris
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

FEATURE_COLUMNS = ["sepal_length_cm", "sepal_width_cm", "petal_length_cm", "petal_width_cm"]
SPECIES = ["setosa", "versicolor", "virginica"]

iris = load_iris(as_frame=False)
X = pd.DataFrame(iris.data, columns=FEATURE_COLUMNS)
y = pd.Series([SPECIES[i] for i in iris.target])
X_train, _, y_train, _ = train_test_split(X, y, test_size=0.2, stratify=y, random_state=42)

pipeline = Pipeline([("scaler", StandardScaler()), ("classifier", LogisticRegression(max_iter=500, random_state=42))])
pipeline.fit(X_train, y_train)

tmp_dir = Path(tempfile.mkdtemp(prefix="nb08_pred_"))
model_file = tmp_dir / "iris_pipeline.joblib"
joblib.dump(pipeline, model_file, compress=3)
deployed = joblib.load(model_file)
print("Deployed model classes_:", list(deployed.classes_))"""
        ),
        nbf.v4.new_markdown_cell("## 2. Validate New Inputs & Inspect `predict()` vs. `predict_proba()`"),
        nbf.v4.new_code_cell(
            """def validate_inputs(df: pd.DataFrame) -> pd.DataFrame:
    missing = [c for c in FEATURE_COLUMNS if c not in df.columns]
    if missing:
        raise ValueError(f"Missing columns: {missing}")
    ordered = df[FEATURE_COLUMNS].copy()
    arr = ordered.to_numpy(dtype=float)
    if not np.isfinite(arr).all() or (arr <= 0).any():
        raise ValueError("All feature measurements must be finite and strictly positive.")
    return ordered

# Normal + Boundary/Uncertain flower inputs
candidates = pd.DataFrame([
    {"note": "Typical Setosa", "sepal_length_cm": 5.1, "sepal_width_cm": 3.5, "petal_length_cm": 1.4, "petal_width_cm": 0.2},
    {"note": "Boundary Versicolor/Virginica", "sepal_length_cm": 6.2, "sepal_width_cm": 2.8, "petal_length_cm": 4.8, "petal_width_cm": 1.8},
    {"note": "Typical Virginica", "sepal_length_cm": 6.9, "sepal_width_cm": 3.1, "petal_length_cm": 5.4, "petal_width_cm": 2.1},
])

X_valid = validate_inputs(candidates)
preds = deployed.predict(X_valid)
probs = deployed.predict_proba(X_valid)

result_df = candidates[["note"]].copy()
result_df["predicted_class"] = preds
for idx, cls_name in enumerate(deployed.classes_):
    result_df[f"prob_{cls_name}"] = np.round(probs[:, idx], 4)

result_df"""
        ),
        nbf.v4.new_markdown_cell(
            "## 3. Student Exercise\n"
            "Pass a DataFrame with swapped column order or a `NaN` measurement to `validate_inputs()` and observe the explicit `ValueError` protecting the model."
        ),
    ]
    nbf.write(make_nb(cells), OUT_DIR / "08_Prediction_and_Probability_using_Deployed_Models.ipynb")


if __name__ == "__main__":
    build_nb05()
    build_nb06()
    build_nb07()
    build_nb08()
    print("Generated 4 Unit 2 notebooks in", OUT_DIR)
