# Flagship Capstone Architecture Plan (`docs/CAPSTONE_ARCHITECTURE.md`)

> **Status:** Authorized for implementation in **Batch C** (`3_Projects_Presentations/Capstone_Project/Cloud_Based_ML_Prediction_Service/`). *(Previously drafted as a Batch A plan; now implemented as part of the authorized Batch C scope.)*

## Capstone Title: Cloud-Based Machine Learning Prediction Service

### 1. Learning Objective
Demonstrate the complete Subject 603 pipeline across all four units:
`Cloud Storage -> Data Preprocessing -> Model Training -> Serialization -> Batch Prediction -> Flask REST API -> Python Client`.

### 2. Proposed Architecture Stages

1. **Dataset Acquisition (`datasets/` / Cloud Storage):** Deterministic Iris classification dataset (`sklearn.datasets.load_iris`) or an openly licensed synthetic tabular dataset saved as CSV/JSON.
2. **Cloud / Local Storage Layer:** Unified path abstraction supporting Google Drive mount (`/content/drive/MyDrive/...`) in Colab and local `datasets/` fallback offline.
3. **Consistent Preprocessing (`StandardScaler` + `Pipeline`):** Fit `StandardScaler` strictly on the training split (`train_test_split(..., random_state=42)`) to prevent data leakage; serialize the fitted pipeline/scaler alongside the classifier.
4. **Model Training & Serialization (Unit 2):** Train a reproducible classifier (`RandomForestClassifier` or `LogisticRegression` with `random_state=42`) and export via `joblib.dump()` (with explicit security notice to load only trusted local artifacts).
5. **Batch Cloud Prediction (Unit 3):** Read unseen batch CSV records via `pd.read_csv()`, apply `apply()` / `StandardScaler().transform()`, run `predict()` / `predict_proba()`, and export scored results via `pd.to_csv()`.
6. **Flask REST API Service (Unit 4):** Expose `/health` (`GET`) and `/predict` (`POST`) endpoints using `Flask()`, `route()`, `request`, `jsonify()`, input schema validation, and `app.run()`.
7. **Python Client Integration:** Query the API via `requests.get()` and `requests.post()`, parse JSON responses, and verify end-to-end integration tests with Flask `test_client()` and live local server checks.
8. **Interactive Architecture Explorer (`L12`):** Browser simulation tracing request payload -> preprocessing -> model inference -> JSON response.
