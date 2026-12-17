# Mini Project 1 — Reusable Iris Flower Classification Model

**Directory:** `3_Projects_Presentations/Mini_Projects/MP01_Iris_Model_Deployment/`  
**Syllabus Alignment:** Subject 603 — Unit 2 (`2.1`–`2.4`), CO3  
**Scope Note:** Local Python training, serialization (Pickle & Joblib), schema validation, and CLI inference only. *(Web APIs using Flask are covered in Unit 4 / Mini Project 3.)*

---

## 1. Project Objectives

1. Load the Iris dataset and split it cleanly into stratified training and test sets (`random_state=42`).
2. Fit a unified Scikit-learn `Pipeline(StandardScaler + LogisticRegression)` strictly on training data to avoid data leakage.
3. Evaluate test accuracy and persist **both** a trusted `.pkl` artifact (`pickle.dump()`) and a trusted `.joblib` artifact (`joblib.dump(..., compress=3)`), alongside `model_metadata.json`.
4. Restore the saved model in an **independent Python CLI process** (`predict_cli.py`), validate incoming measurements, predict flower species (`predict()`), display class probabilities mapped to `classes_` (`predict_proba()`), and verify output parity.

---

## 2. Architecture Diagram

```mermaid
flowchart LR
    D["Iris Dataset<br>(150 rows, 4 features)"] --> T["train_model.py<br>(Stratified Split + Fit Pipeline)"]
    T --> PKL["artifacts/iris_pipeline.pkl"]
    T --> JBL["artifacts/iris_pipeline.joblib"]
    T --> META["artifacts/model_metadata.json"]
    JBL --> CLI["predict_cli.py<br>(Fresh Process CLI)"]
    CSV["sample_inputs.csv<br>or --features args"] --> VAL["Input Schema Validation"]
    VAL --> CLI
    CLI --> OUT["Predicted Species +<br>Probabilities Mapped to classes_"]
```

---

## 3. Quickstart Instructions

```powershell
# 1. Generate trusted model artifacts locally
python train_model.py --output-dir ./artifacts

# 2. Predict from sample CSV in a separate process
python predict_cli.py --model ./artifacts/iris_pipeline.joblib --csv ./sample_inputs.csv

# 3. Predict a single flower from command-line numbers
python predict_cli.py --model ./artifacts/iris_pipeline.pkl --serializer pickle --features 6.2 2.8 4.8 1.8
```

---

## 4. Verified Example Output (Observed Locally on Python 3.14.4 + scikit-learn 1.10.0)

```text
[train_model] Test Accuracy: 0.9333 | Saved Pickle (1454 B) & Joblib (1171 B)
[predict_cli] Sample 0 (5.1, 3.5, 1.4, 0.2) -> setosa | {'setosa': 0.9808, 'versicolor': 0.0192, 'virginica': 0.0}
[predict_cli] Sample 1 (6.2, 2.8, 4.8, 1.8) -> virginica | {'setosa': 0.0018, 'versicolor': 0.3671, 'virginica': 0.6311}
```

---

## 5. Common Errors & Security Rules

- **Security:** Never pass untrusted `.pkl` or `.joblib` files downloaded from unknown sources into `predict_cli.py`.
- **Missing Artifacts:** Run `train_model.py` first before invoking `predict_cli.py`.
- **Invalid Inputs:** Non-numeric strings, missing columns, `NaN`, or non-positive values (`<= 0 cm`) are rejected cleanly with explicit `ValueError` messages.

---

## 6. Suggested Student Extensions & Viva Questions

- **Extension 1:** Add `--compare` flag to compare Pickle vs. Joblib predictions side by side.
- **Extension 2:** Export predictions to a CSV file using `DataFrame.to_csv(..., index=False)` (preparing for Unit 3).
- **Viva Q1:** *Why does `predict_cli.py` accept a `Pipeline` rather than a bare `LogisticRegression`?* Because the `Pipeline` bundles the training-fitted `StandardScaler` so inference data is scaled identically without re-fitting.
- **Viva Q2:** *Why must `predict_proba()` columns be paired with `model.classes_`?* Because `model.classes_` defines the exact class label corresponding to each probability column index.
