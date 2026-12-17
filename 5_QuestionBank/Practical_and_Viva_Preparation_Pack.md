# Subject 603 — Practical & Viva Examination Preparation Pack (Units 1–4)

> **Classification:** Public Student Practice Resource (`facultyApproved: false`, `technically_verified`)  
> **Note:** All practical sets, viva prompts, and checklists below are supplementary study aids authored for Subject 603 preparation—not an official VNSGU practical examination question paper.

---

## 1. Prescribed Syllabus Command Reference Cards

| Function / Symbol | Unit | Primary Role | Key Parameters & Pitfalls |
| :--- | :---: | :--- | :--- |
| `drive.mount()` | 1 | Attach personal Google Drive inside Colab runtime | Path `'/content/drive'`; `force_remount=True`; raises `ModuleNotFoundError` outside Colab |
| `os.listdir()` | 1 | List filenames/folders inside a directory | Returns `list[str]`; combine with `os.path.join()` safely; raises `FileNotFoundError` |
| `open()` | 1 / 2 | Open text (`'r'`, `'w'`) or binary (`'rb'`, `'wb'`) streams | Always use `with open(...)`; specify `encoding='utf-8'` for text, never for binary |
| `pandas.read_csv()` | 1 / 3 | Parse CSV into DataFrame or chunk iterator | `chunksize=`, `usecols=`, `dtype=`, `nrows=`, `encoding='utf-8'` |
| `pandas.read_json()` | 1 | Parse JSON / JSON-lines into DataFrame | Use `lines=True` for NDJSON; avoid untrusted external URLs blindly |
| `pickle.dump()` / `pickle.load()` | 2 | Serialize / restore Python objects via open binary handles | Requires `'wb'`/`'rb'`; NEVER load untrusted `.pkl` files |
| `joblib.dump()` / `joblib.load()` | 2 | Path-friendly serialization optimized for NumPy arrays | `compress=3` shrinks disk size; NEVER load untrusted `.joblib` files |
| `predict()` / `predict_proba()` | 2 / 3 | Discrete label prediction vs probability matrix | Expects 2D input `(n, 4)`; probability columns map to `model.classes_` |
| `DataFrame.to_csv()` | 3 | Export scored DataFrames back to storage | Use `index=False`; use `mode='a', header=False` on chunk > 0 |
| `DataFrame.apply()` | 3 | Apply custom row/column functions (`axis=1`) | Slower than vectorized NumPy ops for pure numeric math |
| `StandardScaler().transform()` | 3 | Apply `z = (x - mean_) / scale_` cleanly | Never call `fit_transform()` at inference time; zero-variance divides by `1.0` |
| `Flask()`, `@app.route()` | 4 | Instantiate WSGI app & bind HTTP methods/routes | Use `Flask(__name__)`; specify `methods=["GET"]` or `["POST"]` |
| `request`, `jsonify()` | 4 | Read active JSON context & emit `application/json` | Validate JSON (`request.get_json(silent=True)`); cast NumPy scalars cleanly |
| `requests.get()`, `requests.post()` | 4 | HTTP client calls to health/predict endpoints | Always set `timeout=`; check `response.status_code` / `raise_for_status()` |
| `app.run()` | 4 | Run local development server cleanly | Keep `host="127.0.0.1"`, `debug=False`; use WSGI in production |

---

## 2. Eleven-Topic Applied Practical & Troubleshooting Drill Scenarios

1. **Python File Access:** Practice reading `datasets/student_cloud_notes.txt` with explicit `encoding='utf-8'` and handling missing files with `try/except FileNotFoundError`.
2. **Pandas CSV & JSON Operations:** Inspect `cloud_storage_inventory.csv` and `cloud_ml_jobs.json`, filter columns with `usecols`, and trace `chunksize=5` iteration counts.
3. **Cloud Storage & Google Colab:** Write Colab-portable path joins (`os.path.join`) and verify local fallback CSV paths when `google.colab` is absent (`try/except ImportError`).
4. **Model Training:** Fit a stratified `80/20` `Pipeline([StandardScaler(), LogisticRegression(max_iter=500, random_state=42)])` on Iris features and record `feature_names_in_`, `classes_`, and held-out test accuracy.
5. **Pickle & Joblib:** Save the identical fitted Pipeline to `.pkl` and `.joblib` (`compress=3`), compare exact file sizes and reload parity, and explain arbitrary code execution hazards.
6. **Feature Scaling:** Compare `StandardScaler().transform()` against an erroneous `fit_transform()` on a 1-row sample and explain why training `mean_`/`scale_` must stay frozen.
7. **Batch Prediction:** Process `datasets/iris_batch_with_errors.csv`, verify rejection of strings, negatives, `inf`, and booleans (`ERR-BOOL`), and explain atomic temp-file replacement via `os.replace()`.
8. **Flask ML Endpoints:** Build `/health`, `/model-info`, `/predict`, and `/predict-batch` returning clean JSON error envelopes (`400`, `405`, `413`, `422`, `503`) without tracebacks.
9. **HTTP Semantics:** Distinguish `GET` vs `POST`, `400 Bad Request` vs `422 Out of Range` vs `503 Service Unavailable`, and `Content-Type: application/json`.
10. **Python Requests Clients:** Send valid and invalid JSON payloads via `requests.post(..., json=..., timeout=5.0)` inside `try/except requests.RequestException`, verifying row export parity.
11. **Capstone Architecture:** Trace the complete end-to-end flow: `train_pipeline.py` -> `.joblib` + `model_metadata.json` -> `batch_pipeline.py` -> `api_server.py` (`GET /` UI & `POST /predict`) -> `client_cli.py`.

---

## 3. High-Frequency Oral Viva Questions & Concise Model Answers

1. **Q:** *Why can't GitHub Pages execute my Flask `predict` API directly?*  
   **A:** GitHub Pages is a static file host (HTML/CSS/JS only). Flask requires a running Python WSGI server process; student APIs execute separately locally or on a Python host.
2. **Q:** *What is the bug if someone omits `header=False` when appending chunk 2 via `to_csv(..., mode='a')`?*  
   **A:** Pandas inserts repeated column header rows mid-file between chunks, breaking downstream numeric CSV parsers.
3. **Q:** *Why check `isinstance(val, bool)` explicitly before checking `isinstance(val, (int, float))` in JSON validation?*  
   **A:** Because in Python `bool` is a subclass of `int` (`isinstance(True, int)` is `True`), so booleans would silently convert to `1.0` or `0.0` flower centimeters without rejection!
4. **Q:** *Does calling `predict_proba()` tell us the guaranteed accuracy of an individual prediction?*  
   **A:** No. Probabilities represent calibrated confidence scores under the fitted model assumptions (`sum ≈ 1.0`), not certainty of ground-truth correctness on unseen or out-of-distribution inputs.
5. **Q:** *How do you keep a failing mid-batch run from overwriting an existing good predictions CSV?*  
   **A:** Stream output to a temporary sibling file first; only invoke atomic `os.replace(tmp_path, target_path)` after every chunk completes cleanly, deleting temp files in cleanup handlers.

---

## 4. Last-Minute Examination Checklist

- [ ] Review all prescribed syllabus constructs across Units 1–4 (`23` unit-level entries / `21` unique items summarized across the `15` reference cards above, from `drive.mount()` through `app.run()`).
- [ ] Memorize HTTP status boundaries (`200`, `400`, `403`, `404`, `405`, `413`, `422`, `503`).
- [ ] Practice writing `with open(..., 'wb'/'rb')`, `StandardScaler` $z = (x - \mu)/\sigma$, and `@app.route('/predict', methods=['POST'])` without syntax slips.
- [ ] Take a timed or untimed **40-question Mixed-Unit Quiz** in the Examination Preparation Centre.
- [ ] Attempt at least **two Mock Theory Examinations** under 2.5-hour self-study timing.
