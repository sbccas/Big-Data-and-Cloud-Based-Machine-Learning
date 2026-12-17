# Mock Theory Examination 02 — Applied Cloud ML & Inference Pipelines

> **Disclaimer:** **Supplementary practice assessment — not an official university examination paper.** Mock practice scores are self-study indicators only and do not predict official VNSGU Subject 603 examination results.  
> **Syllabus Scope:** Complete Subject 603 (Units 1–4, CO1–CO5) · **Suggested Self-Timed Practice:** 2.5 Hours · **Illustrative Practice Weighting:** 70 Marks *(Project-authored suggestion; not an official university marking scheme)*  
> **Status:** `technically_verified` (`facultyApproved: false`)

---

## Section A — Short-Answer & Function Precision *(Suggested: 7 × 2 = 14 Marks)*

1. List the three cloud providers named in Unit 1 (1.1.3) and name one object storage service for each. *(Unit 1 — 1.1.3, 1.2.1)*
2. When reading newline-delimited JSON logs (`NDJSON`), what keyword parameter must be passed to `pandas.read_json()` to prevent `ValueError: Trailing data`? *(Unit 1 — 1.4.3)*
3. Why does a fitted Iris `Pipeline` predict confidently on a training artifact without ever loading the original training CSV during CLI deployment? *(Unit 2 — 2.3.2)*
4. Explain how `model.classes_` determines the meaning of columns inside `model.predict_proba(X)`. *(Unit 2 — 2.4.3)*
5. Why is `DataFrame.to_csv(out_path, index=False)` preferred over `index=True` when exporting scored predictions? *(Unit 3 — 3.4.1, 3.3.3)*
6. Clarify why `flask.request` is NOT called like `request()` inside a Flask view function. *(Unit 4 — 4.4.1)*
7. Give one concrete scenario where **batch prediction** is more suitable than **real-time HTTP API inference**, and one scenario where the reverse holds. *(Unit 4 — 4.1.3)*

---

## Section B — Scenario Diagnostics & Output Prediction *(Suggested: 4 × 7 = 28 Marks)*

8. **Colab Drive Path & Error Diagnosis (Unit 1):**  
   A student writes a script in Google Colab:
   ```python
   import os, pandas as pd
   files = os.listdir("/content/drive/MyDrive/subject603")
   df = pd.read_csv(r"C:\Users\Student\Downloads\603_BDCBML\datasets\iris_new_samples.csv")
   ```
   (a) Identify what happens when Google Drive has not yet been mounted with `drive.mount()`.  
   (b) Explain why line 3 always fails on Colab Linux containers and show the portable path rewrite using `os.path.join()`.

9. **Probability vs. Ground-Truth Correctness (Unit 2):**  
   A flower sample yields `predict_proba()` = `[[0.0018, 0.3671, 0.6311]]` with `classes_ = ['setosa', 'versicolor', 'virginica']`.
   (a) What value does `predict()` return?  
   (b) Why is it scientifically incorrect to describe `0.6311` as "63.11% accuracy" or proof that the prediction cannot be `'versicolor'`?  
   (c) Explain what happens if `predict_proba()` is called on `LinearSVC`.

10. **Feature Ordering & Duplicate Handling (Unit 3):**  
    Explain cleanly why passing a NumPy array extracted from a DataFrame with reversed column order (`[petal_width, petal_length, sepal_width, sepal_length]`) produces silent wrong predictions, and describe an appropriate quarantine vs. strict-rejection policy when invalid rows (`-2.5`, `inf`, `"abc"`) appear mid-batch.

11. **API Request/Response Verification (Unit 4):**  
    Write a complete Python `requests` client function `score_flower(url, features, timeout=5.0)` that:
    - Probes `GET /health` first,
    - Sends `POST /predict` JSON using `requests.post()`,
    - Explicitly handles `requests.Timeout` and non-200 HTTP responses cleanly without silently indexing missing keys.

---

## Section C — System Design & Implementation *(Suggested: 2 × 14 = 28 Marks)*

12. **Safe Atomic Chunked Scoring Architecture (Units 2 & 3):**  
    An upstream data export fails on row 601 (chunk 2) due to an unparseable string `"corrupt"` while an earlier valid output CSV `predictions_latest.csv` already exists on disk.
    - Explain step by step how temporary staging (`tempfile` + `os.replace()`) protects `predictions_latest.csv` from partial corruption or duplicate CSV headers.
    - Compare `DataFrame.apply()` vs vectorized Pandas/NumPy expressions for computing derived batch flags (e.g., `needs_review` when max probability `< 0.70`).

13. **Model Lifecycle & Metadata Validation in Flask APIs (Units 2 & 4):**  
    Explain why a production-minded Flask ML service saves a companion `model_metadata.json` (`modelVersion`, `featureNames`, `classLabels`) alongside `.joblib` artifacts, verifies metadata schema + estimator capabilities (`predict`, `predict_proba`, `classes_`) at startup, enforces `MAX_CONTENT_LENGTH` and batch size caps, and rejects JSON booleans cleanly (`isinstance(val, bool)` is a subclass of `int` in Python!).
