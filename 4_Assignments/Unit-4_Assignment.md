# Unit 4 Assignment — ML Model APIs, Flask & Client Integration (Supplementary)

> **Subject:** 603 — Big Data and Cloud-Based Machine Learning  
> **Unit:** Unit – 4: Model Access through APIs and Cloud Applications (`4.1`–`4.4`)  
> **Course Outcome:** `CO5`

---

## Section 1 — Conceptual & Architectural Tasks

1. **APIs, HTTP & ML Service Architecture (`4.1.1`–`4.1.3`):** Contrast an ML prediction API with a graphical user interface (GUI), explain stateless HTTP communication, clarify why HTTP APIs are not automatically strictly RESTful, and distinguish cloud storage, cloud compute, and a localhost Flask development server (`127.0.0.1`).
2. **Status Codes & Security Hygiene (`4.2.3`, `4.4.3`):** Map a clean API contract covering HTTP `200`, `400`, `404`, `405`, `413`, `415`, `422`, `500`, and `503`. Explain why `app.run(debug=True)` and Flask's built-in development server must never be exposed in production.

---

## Section 2 — Practical Coding Tasks

Using the trained Iris pipeline (`StandardScaler` + `LogisticRegression`, `random_state=42`) and `datasets/iris_api_sample_request.json` / `datasets/iris_api_batch_request.json`:

1. **Task A (`Flask()`, `@app.route()`, `request`, `jsonify()`):** Build a local Flask API loading the trusted pipeline once at startup and exposing `GET /health`, `GET /model-info`, `POST /predict`, and `POST /predict-batch`. Enforce `Content-Type: application/json`, schema validation, NumPy-to-Python JSON conversion (`str()`, `float()`), and clean HTTP status codes (`400`/`405`/`415`/`422`/`503`).
2. **Task B (`requests.get()`, `requests.post()`, `app.run()`):** Write an independent client script that checks `/health`, reads rows from `datasets/iris_batch_valid.csv`, posts JSON records with explicit `timeout=10`, checks `response.status_code`, and exports API predictions with `model_version` to CSV.
3. **Task C (End-to-End Numerical Parity):** Verify across `3` representative samples (including `IRIS-07` boundary case `[6.2, 2.8, 4.8, 1.8]`) that direct Python pipeline inference and `POST /predict` JSON responses agree within `< 1e-10`.

---

## Assessment Rubric (Supplementary)

| Criterion | Weight | Expectation |
| :--- | :---: | :--- |
| API & HTTP Semantics | 25% | Accurate GET vs. POST roles, GUI vs. API distinction, clear status code mapping (`200`/`400`/`404`/`405`/`413`/`415`/`422`/`500`/`503`) |
| Flask API Implementation & Validation | 30% | Startup model loading, safe `request.get_json(silent=True)`, proper `jsonify()`, native Python types, `__main__` guard |
| Client Integration & Error Resilience | 30% | Explicit `requests.get`/`post(..., timeout=...)`, checks status codes, handles timeouts/failures safely, CSV traceability |
| Numerical Parity & Security Discipline | 15% | Matches direct pipeline inference; no `debug=True`, loopback binding `127.0.0.1`, trusted local artifact only |
