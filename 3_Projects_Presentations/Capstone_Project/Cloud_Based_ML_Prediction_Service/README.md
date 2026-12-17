# Flagship Capstone — Cloud-Based Machine Learning Prediction Service

**Directory:** `3_Projects_Presentations/Capstone_Project/Cloud_Based_ML_Prediction_Service/`  
**Subject:** 603 — Big Data and Cloud-Based Machine Learning (`T.Y. B.Sc. Data Science and Analytics`, Semester VI, VNSGU)  
**Course Outcomes Integrated:** `CO1` · `CO2` · `CO3` · `CO4` · `CO5`  
**Important Execution Boundary:** This Python/Flask application executes locally (`127.0.0.1:5050`) and is 100% standalone outside the repository. Static hosts like GitHub Pages cannot run Flask servers.

---

## 1. End-to-End Architecture Across Units 1–4

1. **Data Acquisition (Units 1 & 3):** Bundled deterministic CSV (`sample_inputs.csv`), configurable synthetic batch generator (`1,000+` rows), plus documented Colab Drive mount fallback (`service_core.py`).
2. **Model Training & Persistence (Unit 2):** `train_pipeline.py` fits `Pipeline(StandardScaler + LogisticRegression)` on Fisher Iris (`random_state=42`) and exports **both** trusted `.pkl` and `.joblib` artifacts alongside `model_metadata.json`.
3. **Chunked Batch Prediction (Unit 3):** `batch_pipeline.py` restores either `.joblib` or `.pkl` once, validates inputs, processes chunks atomically (`os.replace`), and saves enriched predictions CSV.
4. **Flask REST API & Teaching UI (Unit 4):** `api_server.py` exposes `/`, `/health`, `/model-info`, `/predict`, and `/predict-batch` (strictly named features, max `100` records per batch, `64 KB` max body, `127.0.0.1`, `debug=False`) backed by `service_core.py`.
5. **Python Requests Client (Unit 4):** `client_cli.py` queries `/health`, `/predict`, and `/predict-batch` using explicit timeouts and saves API predictions cleanly to CSV.

---

## 2. Quick Start (Extracted Standalone Package)

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt

# Step 1: Train & export both .pkl and .joblib + metadata
python train_pipeline.py --output-dir artifacts

# Step 2: Run chunked offline batch scoring
python batch_pipeline.py --model artifacts/iris_pipeline.joblib --input sample_inputs.csv --output artifacts/batch_scored.csv --chunksize 10 --overwrite

# Step 3: Start Flask API + Interactive Teaching Web UI (127.0.0.1:5050)
python api_server.py --model artifacts/iris_pipeline.joblib --port 5050

# Step 4 (In a second terminal): Run Python Requests client CLI
python client_cli.py --url http://127.0.0.1:5050 --features 5.1 3.5 1.4 0.2
python client_cli.py --url http://127.0.0.1:5050 --csv sample_inputs.csv --out artifacts/api_scored.csv
```
