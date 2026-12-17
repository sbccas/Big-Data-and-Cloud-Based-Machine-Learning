"""Generate the eight Unit 3 and Unit 4 Jupyter/Colab notebooks cleanly using nbformat."""

from __future__ import annotations

from pathlib import Path
import nbformat as nbf

U3_DIR = Path("notebooks/Unit-3")
U4_DIR = Path("notebooks/Unit-4")
U3_DIR.mkdir(parents=True, exist_ok=True)
U4_DIR.mkdir(parents=True, exist_ok=True)


def make_nb(cells: list[nbf.NotebookNode]) -> nbf.NotebookNode:
    nb = nbf.v4.new_notebook(cells=cells)
    nb["metadata"]["kernelspec"] = {
        "display_name": "Python 3",
        "language": "python",
        "name": "python3",
    }
    nb["metadata"]["language_info"] = {"name": "python", "version": "3.10+"}
    return nb


def setup_cell(extra: str = "") -> nbf.NotebookNode:
    body = """# Environment Setup (Compatible with Local Jupyter & Google Colab)
import sys
import joblib
import numpy as np
import pandas as pd
import sklearn

print("Python:", sys.version.split()[0], "| sklearn:", sklearn.__version__, "| pandas:", pd.__version__)"""
    if extra:
        body += "\n" + extra
    return nbf.v4.new_code_cell(body)


def write_nb(path: Path, cells: list[nbf.NotebookNode]) -> None:
    nbf.write(make_nb(cells), path)


def build_unit3_notebooks() -> None:
    # NB09 — Accessing Cloud and Remote Datasets
    colab_auth_cell = nbf.v4.new_code_cell(
        """# OPTIONAL (Run interactively ONLY inside Google Colab):
# from google.colab import drive
# drive.mount('/content/drive')
# csv_path = '/content/drive/MyDrive/Subject_603/datasets/iris_batch_valid.csv'"""
    )
    colab_auth_cell.metadata["tags"] = ["colab-interactive-auth"]

    write_nb(
        U3_DIR / "09_Accessing_Cloud_and_Remote_Datasets.ipynb",
        [
            nbf.v4.new_markdown_cell(
                "# NB09 — Accessing Cloud and Remote Datasets\n\n"
                "**Subject 603 — Unit 3 (`3.1.1`, `3.1.2`, `3.4.1`) | CO2 & CO4**\n\n"
                "### Learning Objectives\n"
                "- Load structured datasets from Google Drive (manual Colab OAuth) or local/cloud mirrors.\n"
                "- Inspect dataset metadata, provenance, and missing-path error handling cleanly offline."
            ),
            setup_cell("from pathlib import Path"),
            nbf.v4.new_markdown_cell("## 1. Optional Google Colab Drive Cell (Manual OAuth Only)"),
            colab_auth_cell,
            nbf.v4.new_markdown_cell("## 2. Reproducible Offline Path Resolution & Fallback"),
            nbf.v4.new_code_cell(
                """def load_dataset():
    for candidate in [
        Path("../../datasets/iris_batch_valid.csv"),
        Path("datasets/iris_batch_valid.csv"),
        Path("iris_batch_valid.csv"),
    ]:
        if candidate.exists():
            return pd.read_csv(candidate), f"csv:{candidate}"
    # Deterministic embedded fallback when downloaded without companion CSV
    return pd.DataFrame([
        {"record_id": "REC-000001", "sepal_length_cm": 5.1, "sepal_width_cm": 3.5, "petal_length_cm": 1.4, "petal_width_cm": 0.2, "source_region": "fallback"},
        {"record_id": "REC-000002", "sepal_length_cm": 6.0, "sepal_width_cm": 2.9, "petal_length_cm": 4.5, "petal_width_cm": 1.5, "source_region": "fallback"},
    ]), "embedded_fallback"

df, origin = load_dataset()
print("Loaded from:", origin, "| shape:", df.shape)
print(df.head(3))"""
            ),
            nbf.v4.new_markdown_cell(
                "## 3. Common Error Demo & Student Activity\n"
                "- **Error Check:** Catch `FileNotFoundError` when mistyping a remote/Drive key.\n"
                "- **Exercise:** Filter rows by `source_region` and summarize mean petal length per cloud bucket."
            ),
            nbf.v4.new_code_cell(
                """try:
    pd.read_csv("nonexistent_bucket/missing.csv")
except FileNotFoundError as exc:
    print("Handled expected error cleanly:", type(exc).__name__)"""
            ),
        ],
    )

    # NB10 — Managing Large Datasets with Pandas and Chunk Processing
    write_nb(
        U3_DIR / "10_Managing_Large_Datasets_with_Pandas_and_Chunk_Processing.ipynb",
        [
            nbf.v4.new_markdown_cell(
                "# NB10 — Managing Large Datasets with Pandas and Chunk Processing\n\n"
                "**Subject 603 — Unit 3 (`3.1.3`, `3.4.1`) | CO4**\n\n"
                "> **Clarification:** Pandas `chunksize` limits single-machine RAM, which differs from multi-node distributed Spark clusters."
            ),
            setup_cell("import math, tempfile\nfrom pathlib import Path"),
            nbf.v4.new_code_cell(
                """COLS = ["sepal_length_cm", "sepal_width_cm", "petal_length_cm", "petal_width_cm"]
with tempfile.TemporaryDirectory() as tmp:
    csv_file = Path(tmp) / "batch_1000.csv"
    rng = np.random.default_rng(42)
    df_synth = pd.DataFrame(np.round(rng.uniform(0.3, 7.5, size=(1000, 4)), 2), columns=COLS)
    df_synth.to_csv(csv_file, index=False)

    for csize in [250, 300]:
        counts = [len(chunk) for chunk in pd.read_csv(csv_file, chunksize=csize)]
        expected_chunks = math.ceil(1000 / csize)
        print(f"chunksize={csize} -> chunks={len(counts)} (expected {expected_chunks}) | rows_per_chunk={counts}")
        assert len(counts) == expected_chunks
        assert sum(counts) == 1000"""
            ),
            nbf.v4.new_markdown_cell(
                "## Student Exercise\n"
                "Compare RAM footprint using `df.astype('float32').memory_usage(deep=True).sum()` vs `float64`."
            ),
        ],
    )

    # NB11 — Data Preprocessing and Feature Scaling for Prediction
    write_nb(
        U3_DIR / "11_Data_Preprocessing_and_Feature_Scaling_for_Prediction.ipynb",
        [
            nbf.v4.new_markdown_cell(
                "# NB11 — Data Preprocessing and Feature Scaling for Prediction\n\n"
                "**Subject 603 — Unit 3 (`3.2.1`–`3.2.3`, `3.4.1`, `3.4.2`) | CO4**\n\n"
                "Learn cleaning diagnostics, `StandardScaler().transform()` parity (`z = (x - mean) / scale`), zero-variance protection, and vectorized alternatives to `apply()`."
            ),
            setup_cell("from sklearn.datasets import load_iris\nfrom sklearn.model_selection import train_test_split\nfrom sklearn.preprocessing import StandardScaler"),
            nbf.v4.new_code_cell(
                """COLS = ["sepal_length_cm", "sepal_width_cm", "petal_length_cm", "petal_width_cm"]
iris = load_iris()
X = pd.DataFrame(iris.data, columns=COLS)
X_train, X_test = train_test_split(X, test_size=0.2, stratify=iris.target, random_state=42)

scaler = StandardScaler().fit(X_train)
iris07 = pd.DataFrame([[6.2, 2.8, 4.8, 1.8]], columns=COLS)
print("Correct transform(IRIS-07):", scaler.transform(iris07)[0].round(4).tolist())
print("Wrong refit fit_transform :", StandardScaler().fit_transform(iris07)[0].round(4).tolist())

# Pandas apply vs vectorized comparison
X_test_copy = X_test.copy()
X_test_copy["band_apply"] = X_test_copy.apply(lambda r: "small" if r["petal_length_cm"] < 2.5 else "large", axis=1)
X_test_copy["band_vec"] = np.where(X_test_copy["petal_length_cm"] < 2.5, "small", "large")
assert (X_test_copy["band_apply"] == X_test_copy["band_vec"]).all()
print("apply() and np.where() outputs match cleanly across", len(X_test_copy), "rows")"""
            ),
        ],
    )

    # NB12 — Batch Prediction and Exporting Results
    write_nb(
        U3_DIR / "12_Batch_Prediction_and_Exporting_Results.ipynb",
        [
            nbf.v4.new_markdown_cell(
                "# NB12 — Batch Prediction and Exporting Results\n\n"
                "**Subject 603 — Unit 3 (`3.3.1`–`3.3.3`, `3.4.1`, `3.4.3`) | CO4**\n\n"
                "Restore a trusted locally generated model, execute chunked predictions atomically with single CSV header, and verify chunked vs. full-memory parity."
            ),
            setup_cell(
                "import os, tempfile\nfrom pathlib import Path\n"
                "from sklearn.datasets import load_iris\nfrom sklearn.linear_model import LogisticRegression\n"
                "from sklearn.model_selection import train_test_split\nfrom sklearn.pipeline import Pipeline\nfrom sklearn.preprocessing import StandardScaler"
            ),
            nbf.v4.new_code_cell(
                """COLS = ["sepal_length_cm", "sepal_width_cm", "petal_length_cm", "petal_width_cm"]
SPECIES = ["setosa", "versicolor", "virginica"]
iris = load_iris()
X = pd.DataFrame(iris.data, columns=COLS)
y = pd.Series([SPECIES[i] for i in iris.target])
X_train, X_test, y_train, _ = train_test_split(X, y, test_size=0.2, stratify=y, random_state=42)
pipe = Pipeline([("scaler", StandardScaler()), ("classifier", LogisticRegression(max_iter=500, random_state=42))]).fit(X_train, y_train)

with tempfile.TemporaryDirectory() as tmp:
    tmp_dir = Path(tmp)
    model_file = tmp_dir / "iris.joblib"
    joblib.dump(pipe, model_file, compress=3)
    restored = joblib.load(model_file)  # Trusted locally generated artifact only

    in_csv = tmp_dir / "batch.csv"
    batch_df = X_test.copy()
    batch_df.insert(0, "record_id", [f"REC-{i+1:03d}" for i in range(len(batch_df))])
    batch_df.to_csv(in_csv, index=False)

    out_csv = tmp_dir / "scored.csv"
    staging = tmp_dir / "scored.tmp.csv"
    for idx, chunk in enumerate(pd.read_csv(in_csv, chunksize=10)):
        c = chunk.copy()
        c["predicted_species"] = restored.predict(c[COLS])
        c.to_csv(staging, mode="w" if idx == 0 else "a", header=(idx == 0), index=False)
    os.replace(staging, out_csv)

    scored = pd.read_csv(out_csv)
    assert len(scored) == len(batch_df)
    assert (scored["predicted_species"] == pd.Series([str(x) for x in restored.predict(batch_df[COLS])])).all()
    print("Verified atomic chunked export:", len(scored), "rows | head:")
    print(scored[["record_id", "predicted_species"]].head(4))"""
            ),
        ],
    )


def build_unit4_notebooks() -> None:
    # NB13 — Understanding APIs, HTTP and JSON
    write_nb(
        U4_DIR / "13_Understanding_APIs_HTTP_and_JSON.ipynb",
        [
            nbf.v4.new_markdown_cell(
                "# NB13 — Understanding APIs, HTTP and JSON\n\n"
                "**Subject 603 — Unit 4 (`4.1.1`–`4.1.3`) | CO5**\n\n"
                "Explore JSON serialization rules, NumPy type conversions, HTTP method/status semantics, and why APIs decouple ML inference from client frameworks."
            ),
            setup_cell("import json"),
            nbf.v4.new_code_cell(
                """sample_req = {"sepal_length_cm": 5.1, "sepal_width_cm": 3.5, "petal_length_cm": 1.4, "petal_width_cm": 0.2}
encoded = json.dumps(sample_req)
decoded = json.loads(encoded)
print("Serialized JSON:", encoded)

# Demonstrate NumPy conversion trap vs. safe float() casting
np_val = np.float64(0.9808)
try:
    json.dumps({"np_scalar": np_val, "arr": np.array([1, 2])})
except TypeError as exc:
    print("Expected TypeError without conversion:", exc)

safe = {"prob": float(np_val), "classes": ["setosa", "versicolor", "virginica"]}
print("Safe JSON:", json.dumps(safe))"""
            ),
        ],
    )

    # NB14 — Creating a Machine Learning API using Flask
    write_nb(
        U4_DIR / "14_Creating_a_Machine_Learning_API_using_Flask.ipynb",
        [
            nbf.v4.new_markdown_cell(
                "# NB14 — Creating a Machine Learning API using Flask\n\n"
                "**Subject 603 — Unit 4 (`4.2.1`–`4.2.3`, `4.4.1`) | CO5**\n\n"
                "> **Notebook Safety Note:** Instead of blocking this notebook cell forever with `app.run()`, we test every route deterministically using `app.test_client()`. On Google Colab, `127.0.0.1` refers to the Colab container rather than your local laptop."
            ),
            setup_cell(
                "import math\nfrom flask import Flask, jsonify, request\n"
                "from sklearn.datasets import load_iris\nfrom sklearn.linear_model import LogisticRegression\n"
                "from sklearn.model_selection import train_test_split\nfrom sklearn.pipeline import Pipeline\nfrom sklearn.preprocessing import StandardScaler"
            ),
            nbf.v4.new_code_cell(
                """COLS = ["sepal_length_cm", "sepal_width_cm", "petal_length_cm", "petal_width_cm"]
SPECIES = ["setosa", "versicolor", "virginica"]
iris = load_iris()
X = pd.DataFrame(iris.data, columns=COLS)
y = pd.Series([SPECIES[i] for i in iris.target])
X_train, _, y_train, _ = train_test_split(X, y, test_size=0.2, stratify=y, random_state=42)
pipe = Pipeline([("scaler", StandardScaler()), ("classifier", LogisticRegression(max_iter=500, random_state=42))]).fit(X_train, y_train)

app = Flask(__name__)

@app.route("/health", methods=["GET"])
def health():
    return jsonify({"status": "ok", "model_loaded": True}), 200

@app.route("/predict", methods=["POST"])
def predict():
    body = request.get_json(silent=True)
    if not isinstance(body, dict) or any(c not in body for c in COLS):
        return jsonify({"error": "MISSING_FIELDS"}), 400
    for c in COLS:
        v = body[c]
        if isinstance(v, bool) or not isinstance(v, (int, float)) or not math.isfinite(float(v)) or float(v) <= 0:
            return jsonify({"error": "INVALID_VALUE", "field": c}), 422
    df = pd.DataFrame([body], columns=COLS)
    pred = str(pipe.predict(df)[0])
    probs = pipe.predict_proba(df)[0]
    return jsonify({"predicted_class": pred, "probabilities": {str(c): round(float(probs[i]), 4) for i, c in enumerate(pipe.classes_)}}), 200

with app.test_client() as client:
    print("GET /health ->", client.get("/health").status_code, client.get("/health").get_json())
    r_ok = client.post("/predict", json={"sepal_length_cm": 5.1, "sepal_width_cm": 3.5, "petal_length_cm": 1.4, "petal_width_cm": 0.2})
    print("POST /predict ->", r_ok.status_code, r_ok.get_json())
    print("POST invalid boolean ->", client.post("/predict", json={"sepal_length_cm": True, "sepal_width_cm": 3.5, "petal_length_cm": 1.4, "petal_width_cm": 0.2}).status_code)"""
            ),
        ],
    )

    # NB15 — Consuming ML APIs using Python Requests
    write_nb(
        U4_DIR / "15_Consuming_ML_APIs_using_Python_Requests.ipynb",
        [
            nbf.v4.new_markdown_cell(
                "# NB15 — Consuming ML APIs using Python Requests\n\n"
                "**Subject 603 — Unit 4 (`4.3.1`, `4.3.2`, `4.4.2`, `4.4.3`) | CO5**\n\n"
                "Runs a clean localhost WSGI server (`127.0.0.1`, dynamic ephemeral port) in a daemon thread with guaranteed shutdown so `requests.get()` and `requests.post()` execute real TCP HTTP calls inside Jupyter without hanging."
            ),
            setup_cell(
                "import threading\nimport requests\nfrom flask import Flask, jsonify, request\nfrom werkzeug.serving import make_server\n"
                "from sklearn.datasets import load_iris\nfrom sklearn.linear_model import LogisticRegression\nfrom sklearn.model_selection import train_test_split\nfrom sklearn.pipeline import Pipeline\nfrom sklearn.preprocessing import StandardScaler"
            ),
            nbf.v4.new_code_cell(
                """COLS = ["sepal_length_cm", "sepal_width_cm", "petal_length_cm", "petal_width_cm"]
SPECIES = ["setosa", "versicolor", "virginica"]
iris = load_iris()
X = pd.DataFrame(iris.data, columns=COLS)
y = pd.Series([SPECIES[i] for i in iris.target])
X_train, _, y_train, _ = train_test_split(X, y, test_size=0.2, stratify=y, random_state=42)
pipe = Pipeline([("scaler", StandardScaler()), ("classifier", LogisticRegression(max_iter=500, random_state=42))]).fit(X_train, y_train)

app = Flask(__name__)

@app.route("/health", methods=["GET"])
def health():
    return jsonify({"status": "ok"}), 200

@app.route("/predict", methods=["POST"])
def predict():
    body = request.get_json(silent=True) or {}
    df = pd.DataFrame([[body[c] for c in COLS]], columns=COLS)
    return jsonify({"predicted_class": str(pipe.predict(df)[0])}), 200

server = make_server("127.0.0.1", 0, app)
threading.Thread(target=server.serve_forever, daemon=True).start()
base = f"http://127.0.0.1:{server.server_port}"
try:
    h = requests.get(f"{base}/health", timeout=5.0)
    p = requests.post(f"{base}/predict", json={"sepal_length_cm": 6.2, "sepal_width_cm": 2.8, "petal_length_cm": 4.8, "petal_width_cm": 1.8}, timeout=5.0)
    print("Live HTTP /health:", h.status_code, h.json())
    print("Live HTTP /predict:", p.status_code, p.json())
finally:
    server.shutdown()
    server.server_close()"""
            ),
        ],
    )

    # NB16 — End-to-End API Prediction Workflow
    write_nb(
        U4_DIR / "16_End_to_End_API_Prediction_Workflow.ipynb",
        [
            nbf.v4.new_markdown_cell(
                "# NB16 — End-to-End API Prediction Workflow\n\n"
                "**Subject 603 — Units 1–4 Integration (`4.3.1`–`4.3.3`, `4.4.1`–`4.4.3`) | CO4 & CO5**\n\n"
                "Brings together dataset loading, preprocessing Pipeline persistence, Flask batch API endpoint (`/predict-batch`), Python `requests.post()` client consumption, and CSV output persistence."
            ),
            setup_cell(
                "import tempfile, threading\nfrom pathlib import Path\nimport requests\nfrom flask import Flask, jsonify, request\nfrom werkzeug.serving import make_server\n"
                "from sklearn.datasets import load_iris\nfrom sklearn.linear_model import LogisticRegression\nfrom sklearn.model_selection import train_test_split\nfrom sklearn.pipeline import Pipeline\nfrom sklearn.preprocessing import StandardScaler"
            ),
            nbf.v4.new_code_cell(
                """COLS = ["sepal_length_cm", "sepal_width_cm", "petal_length_cm", "petal_width_cm"]
SPECIES = ["setosa", "versicolor", "virginica"]
iris = load_iris()
X = pd.DataFrame(iris.data, columns=COLS)
y = pd.Series([SPECIES[i] for i in iris.target])
X_train, X_test, y_train, _ = train_test_split(X, y, test_size=0.2, stratify=y, random_state=42)
pipe = Pipeline([("scaler", StandardScaler()), ("classifier", LogisticRegression(max_iter=500, random_state=42))]).fit(X_train, y_train)

with tempfile.TemporaryDirectory() as tmp:
    tmp_dir = Path(tmp)
    model_path = tmp_dir / "capstone_mini.joblib"
    joblib.dump(pipe, model_path, compress=3)
    restored = joblib.load(model_path)

    app = Flask(__name__)

    @app.route("/predict-batch", methods=["POST"])
    def predict_batch():
        records = (request.get_json(silent=True) or {}).get("records", [])
        df_req = pd.DataFrame(records, columns=COLS)
        preds = [str(p) for p in restored.predict(df_req)]
        return jsonify({"predictions": preds}), 200

    server = make_server("127.0.0.1", 0, app)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        sample_df = X_test.head(5).copy()
        records = sample_df.to_dict(orient="records")
        resp = requests.post(f"http://127.0.0.1:{server.server_port}/predict-batch", json={"records": records}, timeout=5.0)
        resp.raise_for_status()
        sample_df["predicted_species"] = resp.json()["predictions"]
        out_csv = tmp_dir / "api_predictions.csv"
        sample_df.to_csv(out_csv, index=False)
        print("Saved API batch CSV with", len(sample_df), "rows:")
        print(sample_df[["petal_length_cm", "petal_width_cm", "predicted_species"]])
    finally:
        server.shutdown()
        server.server_close()"""
            ),
        ],
    )


def main() -> None:
    build_unit3_notebooks()
    build_unit4_notebooks()
    print("Generated NB09-NB12 under notebooks/Unit-3 and NB13-NB16 under notebooks/Unit-4.")


if __name__ == "__main__":
    main()
