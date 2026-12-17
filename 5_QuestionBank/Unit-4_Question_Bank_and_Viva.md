# Unit 4 Question Bank & Viva Preparation (Supplementary)

> **Subject:** 603 — Big Data and Cloud-Based Machine Learning  
> **Unit:** Unit – 4: Model Access through APIs and Cloud Applications (`4.1`–`4.4`)  
> **Note:** Supplementary study & exam practice material aligned with VNSGU syllabus subtopics `4.1.1`–`4.4.3`. These quantities and questions are project-authored, not an official university examination paper.

---

## Part A — Short-Answer Questions (20 Questions, 2–3 Marks Style)

1. **(4.1.1)** Define an API in the context of Machine Learning systems and contrast it with a Graphical User Interface (GUI).
2. **(4.1.1)** What does stateless HTTP communication imply for a prediction API?
3. **(4.1.2)** Give two reasons why web/mobile apps invoke a central ML API instead of deserializing `.pkl` files inside the client.
4. **(4.1.2)** Why is not every JSON-over-HTTP ML API automatically considered strictly RESTful?
5. **(4.1.3)** Contrast batch offline scoring (`Unit 3`) with online real-time API inference (`Unit 4`).
6. **(4.2.1)** State three reasons Flask is effective for building introductory Python ML APIs, alongside one limitation of `app.run()`.
7. **(4.2.1)** Can GitHub Pages directly execute a Python Flask server? Explain briefly.
8. **(4.2.2)** Why do we create `app = Flask(__name__)` and load our serialized pipeline once at startup?
9. **(4.2.2)** Clarify how `@app.route(...)` relates to `route()` in Python syntax and what happens on wrong HTTP verbs (`405`).
10. **(4.2.3)** Explain why Flask's `request` is described as a context-local proxy object rather than a standalone file function.
11. **(4.2.3)** Why use `request.get_json(silent=True)` instead of `request.json` blindly inside `/predict`?
12. **(4.2.3)** Contrast HTTP status codes `400 Bad Request`, `415 Unsupported Media Type`, and `422 Unprocessable Content`.
13. **(4.2.3)** Explain why NumPy outputs (`np.int64`, `np.float32`, `ndarray`, and defensively `np.float64`/`np.str_`) should be converted using `int()`, `float()`, `str()`, or `.tolist()` before `jsonify()`.
14. **(4.3.1)** Why should every `requests.get()` and `requests.post()` call include an explicit `timeout=` parameter?
15. **(4.3.1)** What is the difference between `requests.post(url, data=d)` and `requests.post(url, json=d)`?
16. **(4.3.2)** Why should `/predict` return class probabilities as a named dictionary mapped via `model.classes_` rather than an unlabeled list?
17. **(4.3.3)** Clearly distinguish cloud object storage, cloud backend compute, and localhost `http://127.0.0.1:5000`.
18. **(4.4.1)** What does `jsonify({...})` add that raw `json.dumps({...})` lacks?
19. **(4.4.3)** Why must `app.run(debug=True)` never be enabled in shared or production environments?
20. **(4.4.3)** Why wrap `app.run(...)` inside `if __name__ == "__main__":`?

---

## Part B — Long-Answer Questions (12 Questions, 5–7 Marks Style)

1. **(4.1.1–4.1.3)** Illustrate the client-server HTTP ML API lifecycle using a clean architecture diagram, explaining endpoints, GET vs. POST semantics, JSON payloads, request/response headers, and status codes (`200`, `400`, `404`, `405`, `413`, `415`, `422`, `500`, `503`).
2. **(4.1.2–4.1.3)** Compare offline batch prediction pipelines against online HTTP ML APIs across latency, payload size, consumer types, error recovery, and failure modes.
3. **(4.2.1–4.2.3)** Design and explain a complete modular Flask Iris Prediction API (`GET /health`, `GET /model-info`, `POST /predict`, `POST /predict-batch`), detailing startup artifact validation, payload size bounds (`MAX_CONTENT_LENGTH`), schema checks, and JSON response formatting.
4. **(4.2.3)** Discuss production-readiness gaps in Flask's Werkzeug development server (`app.run()`) vs. WSGI production servers (Gunicorn/Waitress), debug-mode security hazards, and input sanitization.
5. **(4.3.1–4.3.3)** Walk through a cloud-data-to-API client integration pipeline using Python `requests`: loading CSV datasets, constructing validated single/batch JSON payloads, handling network timeouts & non-200 HTTP responses, and exporting traceable results with `model_version`.
6. **(4.4.1)** Explain `Flask()`, `@app.route()`, `flask.request`, and `jsonify()` thoroughly with syntax, parameter behavior, Python type nuances, and practical examples.
7. **(4.4.2)** Explain `requests.get()` and `requests.post()` with syntax, headers, `json=` vs. `data=`, timeouts, response attributes (`status_code`, `.json()`, `.headers`), and exception handling (`requests.RequestException`).
8. **(4.4.3)** Explain `app.run()` parameters (`host`, `port`, `debug`), loopback binding (`127.0.0.1`) vs. `0.0.0.0`, `__main__` module import safety, and non-blocking automated testing with `app.test_client()`.
9. **(4.1–4.4)** Explain the architecture of the Flagship Capstone (`Cloud_Based_ML_Prediction_Service`), tracing how Unit 1 storage, Unit 2 Pickle/Joblib models, Unit 3 batch validation/scaling, and Unit 4 Flask API/client work together with strict numerical parity.
10. **(4.2–4.4)** Analyze five common Flask API runtime errors (`415` wrong media type, `400` malformed JSON or missing/wrong-type fields, `422` out-of-range measurements, `TypeError` serializing NumPy arrays/`np.int64`, `ConnectionRefusedError`/`Timeout` on client) and how to diagnose and prevent each.

---

## Part C — Practical Exam-Style Exercises (10 Prompts)

1. Build a minimal `GET /health` Flask app returning JSON readiness + `model_version` (`200` or `503`).
2. Add a `GET /model-info` route exposing `feature_names`, `classes`, and test accuracy without leaking internals.
3. Implement `POST /predict` validating all four Iris features as positive finite floats in `(0, 15]` cm—returning `400` for missing or non-numeric/boolean keys and `422` for out-of-range measurements.
4. Explicitly catch non-JSON `Content-Type: text/plain` (`415`) and malformed JSON bodies (`400`) inside `/predict`.
5. Implement `POST /predict-batch` enforcing a max batch cap (`100` records) and returning per-record predictions + summary counts.
6. Test all endpoints (`200`, `400`, `404`, `405`, `413`, `415`, `422`, `503`) cleanly using Flask's `app.test_client()`.
7. Start a temporary Werkzeug server on `127.0.0.1` in Python, issue real `requests.get()` and `requests.post()` calls with `timeout=5`, and verify identical responses.
8. Demonstrate `requests.exceptions.ConnectionError` and `Timeout` handling cleanly when the server port is closed or unreachable.
9. Write a CSV-to-API client reading `datasets/iris_batch_valid.csv` (`30` rows), posting JSON to `/predict-batch`, and saving returned predictions + probabilities to CSV.
10. Verify `< 1e-10` numerical probability parity between direct Python pipeline scoring and HTTP `POST /predict` on `datasets/iris_api_sample_request.json`.

---

## Part D — Viva Voce Questions with Public Self-Study Answers (20 Questions)

1. **Q:** *What is an ML API?* **A:** An HTTP/JSON network interface allowing client applications to send inputs and receive model predictions without embedding Python training code.
2. **Q:** *Difference between API and GUI?* **A:** GUIs target human screen interaction; APIs exchange structured machine-readable JSON between programs.
3. **Q:** *Why are GET and POST separated?* **A:** `GET` fetches safe metadata/health without a body; `POST` transmits structured feature JSON for inference.
4. **Q:** *Is every JSON-over-HTTP API strictly RESTful?* **A:** No—action endpoints like `POST /predict` follow HTTP/JSON RPC conventions rather than pure REST resource CRUD.
5. **Q:** *What does `app = Flask(__name__)` do?* **A:** Creates the WSGI Flask application instance anchored to the current module path.
6. **Q:** *How is `route()` applied in Flask code?* **A:** As the `@app.route('/path', methods=[...])` decorator above a view function.
7. **Q:** *What kind of object is `flask.request`?* **A:** A request-context proxy exposing headers, HTTP method, and parsed JSON inside active handlers.
8. **Q:** *Why prefer `request.get_json(silent=True)`?* **A:** It returns `None` on invalid JSON so your handler can emit clean JSON `400` instead of HTML error pages.
9. **Q:** *What does `jsonify()` return?* **A:** A Flask HTTP Response with `Content-Type: application/json`.
10. **Q:** *Why convert `probs[i]` and integer predictions with `float()`/`int()` before `jsonify()`?* **A:** Native Python `float`, `int`, and `str` avoid `TypeError` from NumPy types such as `np.int64`/`ndarray` and ensure portable JSON formatting.
11. **Q:** *Difference between HTTP `400` and `422` in our Subject 603 API?* **A:** `400` indicates malformed JSON, wrong JSON type (like `bool`), or missing/unexpected feature keys; `422` indicates valid numeric JSON whose values exceed allowed domain bounds `(0, 15]` cm or batch caps.
12. **Q:** *What triggers `405 Method Not Allowed`?* **A:** Sending a disallowed HTTP verb (e.g., `GET`) to an existing `POST`-only endpoint like `/predict`.
13. **Q:** *What triggers `415 Unsupported Media Type`?* **A:** Posting non-JSON content (like `text/plain`) without `Content-Type: application/json`.
14. **Q:** *What triggers `503 Service Unavailable`?* **A:** The server process is running, but the required trained model artifact is unloaded/missing.
15. **Q:** *In `requests.post(url, json=payload)`, why use `json=` over `data=`?* **A:** `json=` serializes the dictionary to JSON and automatically sets `Content-Type: application/json`.
16. **Q:** *Why always include `timeout=10` in `requests.get()`/`post()`?* **A:** To keep clients from hanging indefinitely on stalled servers or broken network connections.
17. **Q:** *Why never set `debug=True` in shared Flask deployments?* **A:** Werkzeug's debug console permits arbitrary code execution if exposed.
18. **Q:** *Can GitHub Pages run `app.run()`?* **A:** No—GitHub Pages hosts static HTML/CSS/JS only; Flask requires a live Python/WSGI server.
19. **Q:** *Why bind localhost demos to `127.0.0.1`?* **A:** Loopback restricts traffic to the developer's own machine safely during testing.
20. **Q:** *How do you verify a Flask app in `pytest` without hanging on `app.run()`?* **A:** Wrap `app.run()` in `if __name__ == '__main__':` and test routes via `app.test_client()` or bounded Werkzeug test servers.
