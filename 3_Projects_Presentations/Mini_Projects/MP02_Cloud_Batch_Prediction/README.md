# Mini Project 2 — Cloud Dataset Batch Prediction System

**Directory:** `3_Projects_Presentations/Mini_Projects/MP02_Cloud_Batch_Prediction/`  
**Syllabus Alignment:** Subject 603 — Unit 3 (`3.1`–`3.4`), CO4  
**Scope Note:** Self-contained Python CLI application runnable completely offline with zero repo-local imports. Google Drive / remote cloud storage is optional and documented below.

---

## 1. Objectives

1. Load unseen CSV datasets (e.g., `sample_inputs.csv` or generated `1,000`-row cloud batches).
2. Validate feature names, column ordering, numeric types, finite values, and domain bounds `(0, 15]` cm.
3. Isolate or reject malformed rows cleanly (`sample_invalid_inputs.csv`) according to CLI policy (`--drop-invalid` vs. strict fail-fast).
4. Restore a trusted locally trained `Pipeline(StandardScaler + LogisticRegression)` `.joblib` artifact once and score records incrementally in configurable chunks (`--chunksize`).
5. Export scored CSV predictions (`predicted_species`, probabilities, `confidence`) atomically via temporary file staging (`os.replace`) preserving row order and `record_id`.

---

## 2. Quick Execution

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt

# 1. Train trusted local Pipeline artifact
python train_model.py --output-dir artifacts

# 2. Generate optional 1,000-row synthetic cloud batch CSV
python generate_sample_data.py --rows 1000 --out sample_batch_1000.csv

# 3. Run chunked batch prediction (chunks of 10 or 250)
python batch_predict.py --model artifacts/iris_pipeline.joblib --input sample_inputs.csv --output predictions_out.csv --chunksize 10 --overwrite
```
