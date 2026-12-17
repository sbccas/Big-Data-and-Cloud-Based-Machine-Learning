# Mini Project 3 — Flask-Based ML Prediction API

**Directory:** `3_Projects_Presentations/Mini_Projects/MP03_Flask_ML_Prediction_API/`  
**Syllabus Alignment:** Subject 603 — Unit 4 (`4.1`–`4.4`), CO5  
**Scope Note:** Self-contained localhost Flask microservice (`127.0.0.1`, `debug=False`) + Python `requests` client runnable offline with zero repo-local imports.

---

## 1. Endpoints & API Contract

| Endpoint | Method | Purpose | Success Code | Error Codes |
| :--- | :--- | :--- | :---: | :--- |
| `/health` | `GET` | Readiness & loaded model status | `200` | `503` if model unavailable |
| `/model-info` | `GET` | Model version, features, units, classes, limits *(no internal paths)* | `200` | `503` if model unavailable |
| `/predict` | `POST` | Single-record named-feature Iris classification | `200` | `400`, `413`, `415`, `422`, `500`, `503` |
| `/predict-batch` | `POST` | Ordered batch classification (`1..100` records) | `200` | `400`, `413`, `415`, `422`, `500`, `503` |

---

## 2. Quick Execution

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt

# 1. Generate trusted locally trained model
python train_model.py --output-dir artifacts

# 2. Terminal 1: Start localhost Flask service
python app.py --model artifacts/iris_pipeline.joblib --port 5000

# 3. Terminal 2: Query API using Python Requests client
python predict_client.py --url http://127.0.0.1:5000 --json sample_request.json
python predict_client.py --url http://127.0.0.1:5000 --batch-json sample_batch_request.json
```
