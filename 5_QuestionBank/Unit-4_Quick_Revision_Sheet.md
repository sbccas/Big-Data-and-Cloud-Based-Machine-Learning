# Unit 4 Quick Revision Sheet — Model Access through APIs & Cloud Applications

> **Exam Focus:** Subtopics `4.1.1` – `4.4.3` | **CO:** `CO5`

## 1. Core Concepts at a Glance

- **APIs in ML Systems (`4.1.1`–`4.1.3`):** Machine-to-machine HTTP/JSON interface decoupling consumers from Python weights. Stateless per request. Unlike GUIs (visual for humans), APIs serve apps cleanly over HTTP. Not every JSON endpoint (`/predict`) is strictly resource-RESTful.
- **Flask Service Architecture (`4.2.1`–`4.2.3`):** Load trusted `.joblib` pipeline **once** at startup; route `GET /health` (`200`/`503`), `GET /model-info`, `POST /predict`, and `POST /predict-batch`. Enforce `MAX_CONTENT_LENGTH`, `application/json`, schema validation, and explicit `str()`/`float()` conversion on NumPy outputs.
- **Client Integration (`4.3.1`–`4.3.3`):** Read source CSVs, post JSON via `requests.post(..., json=payload, timeout=10)`, inspect `response.status_code`, validate responses, and write traceable CSV outputs tagged with `model_version`. Static sites (GitHub Pages) **never** run Flask servers.

## 2. Canonical HTTP Status Codes (`4.1.3` / `4.2.3`)

- `200 OK` (valid inference/health) | `400 Bad Request` (malformed JSON, missing/unexpected keys, or wrong type/`bool`) | `404 Not Found` (unknown route) | `405 Method Not Allowed` (`GET` on `POST`-only endpoint) | `413 Content Too Large` | `415 Unsupported Media Type` (non-JSON `Content-Type`) | `422 Unprocessable Content` (values out of `(0, 15]` cm range, non-finite, or batch limit exceeded) | `500 Internal Server Error` | `503 Service Unavailable` (model unloaded)

## 3. Seven Mandatory Unit 4 Functions & Proxies (`4.4.1`–`4.4.3`)

| Symbol | Package | Key Usage | Important Nuance / Pitfall |
| :--- | :--- | :--- | :--- |
| `Flask(__name__)` | `flask` | Create central WSGI application instance | Load trusted model once at startup, not inside route handlers |
| `@app.route('/predict', methods=['POST'])` | `flask` | Decorator method binding URL + HTTP verbs | Calling disallowed verb returns HTTP `405` automatically |
| `request` | `flask` | Context proxy (`request.get_json(silent=True)`) | Thread/context proxy (NOT a standalone function); guard `None` |
| `jsonify(dict)` | `flask` | Build Response with `Content-Type: application/json` | Convert `np.int64`/`np.float32`/`ndarray` via `int()`/`float()`/`.tolist()` first |
| `requests.get(url, timeout=5)` | `requests` | Fetch `/health` or `/model-info` JSON safely | Always set `timeout` and catch `requests.RequestException` |
| `requests.post(url, json=data, timeout=10)` | `requests` | Send JSON payload cleanly (`application/json`) | Passing `data=` instead of `json=` omits JSON header |
| `app.run(host='127.0.0.1', port=5000)` | `flask` | Local Werkzeug development HTTP server | Wrap in `__main__`; NEVER use `debug=True` or dev server in production |
