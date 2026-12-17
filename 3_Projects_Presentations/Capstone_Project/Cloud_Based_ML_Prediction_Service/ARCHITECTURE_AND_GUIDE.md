# Capstone Engineering Guide & CO1–CO5 Alignment

## 1. CO1–CO5 Academic Mapping

| Course Outcome | Capstone Stage | Concrete Artifact / Behavior |
| :--- | :--- | :--- |
| **CO1 / CO2** | Stage 1 — Cloud & Local Storage | Unified path helper checking Google Colab `/content/drive/...`, local CSV, and deterministic synthetic fallback without OAuth lock-in |
| **CO3** | Stages 2 & 3 — Training & Persistence | `train_pipeline.py` exports dual `.pkl` + `.joblib` pipelines + provenance JSON with strict local trust rules |
| **CO4** | Stage 4 — Batch Data Pipeline | `batch_pipeline.py` reuses frozen `StandardScaler` inside chunks (`chunksize`) and writes prediction CSV atomically |
| **CO5** | Stages 5 & 6 — Flask API & Client | `api_server.py` + `templates/index.html` + `client_cli.py` validate schemas, enforce limits, and verify numerical parity |

## 2. API Contract Summary

- `GET /` — Renders the interactive local teaching UI (`templates/index.html`) showing model status, Iris presets, probability bars, and validation feedback.
- `GET /health` — Returns `200` (`{"status":"ok","model_loaded":true,"model_version":"iris-logreg-v1.0.0"}`) or `503`.
- `GET /model-info` — Returns public schema, units, class labels, and limits *(never leaks server disk paths)*.
- `POST /predict` — Validates 4 named Iris floats `(0, 15]` (rejecting booleans/NaN/Inf/extra keys) and returns `predicted_class` + `probabilities`.
- `POST /predict-batch` — Validates `records` list (`1..100`) and preserves input row order.

## 3. Limitations, Security & Viva Notes

1. **Dataset Scope:** The 150-row Iris model teaches deployment engineering cleanly (`0.9333` test split accuracy); it is not an industrial cluster classifier.
2. **Flask Development Server:** `api_server.py` defaults to `127.0.0.1` and `debug=False`. For multi-worker hosting, wrap `create_capstone_app()` under Gunicorn or Waitress behind HTTPS.
3. **Security Controls:** No arbitrary `.pkl`/`.joblib` upload endpoint; no unrestricted remote URL fetching inside Flask handlers (`SSRF` prevention); strict `64 KB` request size cap (`413`).
4. **Viva Question Sample:** *How does the Capstone ensure predictions from batch CSV scoring match the `/predict` API?* Both pathways call the exact same `score_dataframe()` + `Pipeline` logic in `service_core.py`, verified within `1e-10` numerical tolerance.
