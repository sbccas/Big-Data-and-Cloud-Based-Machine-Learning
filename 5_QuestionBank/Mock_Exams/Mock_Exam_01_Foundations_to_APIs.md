# Mock Theory Examination 01 — Cloud Foundations to Model APIs

> **Disclaimer:** **Supplementary practice assessment — not an official university examination paper.** Mock practice scores are self-study indicators only and do not predict official VNSGU Subject 603 examination results.  
> **Syllabus Scope:** Complete Subject 603 (Units 1–4, CO1–CO5) · **Suggested Self-Timed Practice:** 2.5 Hours · **Illustrative Practice Weighting:** 70 Marks *(Project-authored suggestion; not an official university marking scheme)*  
> **Status:** `technically_verified` (`facultyApproved: false`)

---

## Section A — Short-Answer & Core Concepts *(Suggested: 7 × 2 = 14 Marks)*

1. Define **Object Storage** and explain how an object key differs from a traditional nested directory path. *(Unit 1 — 1.2.1)*
2. State the primary consequence of saving training files inside `/content/` instead of `/content/drive/MyDrive/` inside Google Colab. *(Unit 1 — 1.3.2)*
3. Distinguish between model **training** (`fit()`) and model **deployment/inference** (`predict()`). *(Unit 2 — 2.1.2)*
4. Explain what Python file modes `'wb'` and `'rb'` signify during `pickle.dump()` and `pickle.load()`. *(Unit 2 — 2.2.2, 2.4.1)*
5. Write the mathematical formula applied by `StandardScaler().transform(X)` and explain what happens when a feature has zero training variance (`scale_ == 0`). *(Unit 3 — 3.2.2, 3.4.2)*
6. Clarify the exact syntactic roles of `Flask()` and `@app.route()` in a Python API module. *(Unit 4 — 4.4.1)*
7. Explain why `requests.post(url, json=payload)` should always specify a `timeout=` argument in ML client applications. *(Unit 4 — 4.3.1, 4.4.2)*

---

## Section B — Comparisons, Output Prediction & Code Analysis *(Suggested: 4 × 7 = 28 Marks)*

8. **Code Output & Chunk Analysis (Unit 1 & Unit 3):**  
   A dataset `sensor_cloud.csv` contains `1,050` valid rows. A student writes:
   ```python
   total_rows = 0
   chunk_counts = []
   for chunk in pd.read_csv("sensor_cloud.csv", chunksize=400):
       total_rows += len(chunk)
       chunk_counts.append(len(chunk))
   ```
   (a) What are `total_rows` and `chunk_counts` after the loop finishes?  
   (b) Explain why Pandas `chunksize` processing differs conceptually from distributed cluster processing (e.g., Spark).

9. **Pickle vs. Joblib & Security Boundary (Unit 2):**  
   Compare `pickle` and `joblib` across native stdlib availability, compression options, NumPy-heavy models, and version coupling. Then explain why neither `pickle.load()` nor `joblib.load()` may ever be exposed to untrusted user-uploaded `.pkl`/`.joblib` files.

10. **Preprocessing Skew Detection (Unit 3):**  
    Compare calling `StandardScaler().fit_transform(X_batch)` vs. invoking a training-fitted `pipeline.predict(X_batch)` on a single unseen Iris observation `[5.1, 3.5, 1.4, 0.2]`. Predict what mathematically fails when `fit_transform()` is mistakenly called on a single row!

11. **HTTP Status & JSON Serialization (Unit 4):**  
    Identify the appropriate HTTP status codes returned by the Subject 603 Capstone API (`MP03` / `Capstone`) for:  
    (a) Missing `"petal_width_cm"` in `POST /predict`  
    (b) Supplying `"sepal_length_cm": -3.5`  
    (c) Calling `GET /predict` instead of `POST /predict`  
    (d) Sending a valid `POST /predict` before the `.joblib` artifact is loaded (`MODEL = None`).

---

## Section C — Applied Architecture & Troubleshooting Scenarios *(Suggested: 2 × 14 = 28 Marks)*

12. **End-to-End Batch Cloud Inference Workflow (Units 1, 2 & 3):**  
    Design and write clean Python pseudocode / structured Python implementation to:
    - Read an incoming cloud-exported CSV in `chunksize=500` batches,
    - Validate required numeric columns `["sepal_length_cm", "sepal_width_cm", "petal_length_cm", "petal_width_cm"]` while rejecting booleans, strings, `NaN`/`Inf`, and out-of-range measurements,
    - Score valid records using a single pre-loaded `joblib.load()` Scikit-learn `Pipeline`,
    - Append scored CSV rows with `header=True` on chunk 0 and `header=False` on subsequent chunks using an atomic temp-file + `os.replace()` write pattern. Explain every safeguard.

13. **REST API & Client Integration Architecture (Unit 4 Capstone):**  
    Explain step by step how the **Cloud-Based ML Prediction Service** separates static browser delivery from live Python API serving:
    - Draw or describe the architecture linking User/Client (`client_cli.py` / local HTML) -> `POST /predict` (`Flask` + `request.get_json()`) -> `Pipeline` -> `jsonify()` response.
    - Explain why GitHub Pages cannot directly execute Flask `app.run()`, and why production Flask apps replace Werkzeug's dev server (`debug=False`) with a WSGI server.
