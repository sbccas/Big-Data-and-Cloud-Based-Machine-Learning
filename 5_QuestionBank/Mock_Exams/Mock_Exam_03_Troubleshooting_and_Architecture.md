# Mock Theory Examination 03 — Troubleshooting, Edge Cases & Architecture

> **Disclaimer:** **Supplementary practice assessment — not an official university examination paper.** Mock practice scores are self-study indicators only and do not predict official VNSGU Subject 603 examination results.  
> **Syllabus Scope:** Complete Subject 603 (Units 1–4, CO1–CO5) · **Suggested Self-Timed Practice:** 2.5 Hours · **Illustrative Practice Weighting:** 70 Marks *(Project-authored suggestion; not an official university marking scheme)*  
> **Status:** `technically_verified` (`facultyApproved: false`)

---

## Section A — Rapid Conceptual Verification *(Suggested: 7 × 2 = 14 Marks)*

1. Explain what HTTP `403 Forbidden` and pre-signed URLs signify when accessing cloud datasets. *(Unit 1 — 1.2.3)*
2. Name the two parameters of `open()` used to load a text note file cleanly with deterministic descriptor closing. *(Unit 1 — 1.4.2)*
3. Why should generated `.pkl` / `.joblib` files generally be listed in `.gitignore` rather than committed to source control? *(Unit 2 — 2.3.1)*
4. Identify the exact Scikit-learn attribute used to store DataFrame input column names recorded during `.fit()`. *(Unit 2 — 2.3.3)*
5. What happens when a Scikit-learn `Pipeline(StandardScaler + LogisticRegression)` is externally pre-scaled a second time before calling `pipeline.predict()`? *(Unit 3 — 3.2.2)*
6. Why should NumPy prediction scalars and arrays (`np.int64`, `np.float32`, `ndarray`) be converted explicitly to native Python `int` / `float` / `list` before serialization inside Flask `jsonify()` responses? *(Unit 4 — 4.4.1)*
7. Explain the purpose of `if __name__ == "__main__": app.run(host="127.0.0.1", port=5000, debug=False)`. *(Unit 4 — 4.4.3)*

---

## Section B — Bug Hunt & Remediation Design *(Suggested: 4 × 7 = 28 Marks)*

8. **Spot Four Bugs in One Deployment Script (Units 1 & 2):**  
   Identify every defect in this broken script and rewrite it cleanly:
   ```python
   import pickle, pandas as pd
   from sklearn.preprocessing import StandardScaler
   with open("model.pkl", "w") as f:
       model = pickle.load(f)
   df = pd.read_csv("new_iris.csv")
   X = StandardScaler().fit_transform(df)
   print(model.predict([5.1, 3.5, 1.4, 0.2]))
   ```
   *(Hint: inspect file mode, scaling fit leakage, extra ID column risks, and 1D vs 2D prediction shape.)*

9. **JSON Encoding & Boolean Subtlety in Flask (Unit 4):**  
   In Python, `isinstance(True, (int, float))` evaluates to **`True`** because `bool` subclasses `int`. Explain why failing to explicitly check `not isinstance(val, bool)` creates silent prediction bugs in an Iris API endpoint, and demonstrate clean defensive validation returning `400 INVALID_FIELD_TYPE`.

10. **Cloud CSV Ingestion Memory Management (Units 1 & 3):**  
    You must process a 120,000-row CSV stored cleanly via a cloud sync folder. Explain how `usecols`, compact `dtype={"sepal_length_cm": "float32"}`, and `chunksize` reduce peak memory without altering model feature expectations (noting `Pipeline` casting behavior cleanly).

11. **API Client Retry & Timeout Design (Unit 4):**  
    Distinguish non-retryable client validation failures (`400 Bad Request`, `422 Out of Range`) from transient transport/gateway issues (`Timeout`, `503 Service Unavailable`). Why should a client never blindly loop forever retrying an invalid `400` payload?

---

## Section C — Applied Capstone Synthesis *(Suggested: 2 × 14 = 28 Marks)*

12. **Cross-Interface Prediction Parity Guarantee (Units 2, 3 & 4):**  
    A single flower measurement `[6.2, 2.8, 4.8, 1.8]` must produce matching predicted class and probabilities within `< 1e-10` across:  
    (a) Original Python fitted Pipeline,  
    (b) Restored Pickle/Joblib CLI,  
    (c) Chunked Batch CSV workflow, and  
    (d) Flask `/predict` & `/predict-batch` HTTP endpoints.  
    Detail every source of mismatch (e.g., fitting twice, swapped feature columns, mismatched `classes_` column ordering, unpinned dependency breaks, or rounding intermediate CSV exports prematurely) and how to test parity programmatically.

13. **Security & Static vs. Backend Separation Review (Units 1–4):**  
    Contrast how a static educational website (like Astro on GitHub Pages) differs operationally from a live Flask ML API server. Explain at least five security controls required before exposing any ML prediction API beyond `127.0.0.1` loopback (trusted serialization only, input validation, body size / batch bounds, disabling Flask `debug=True`, WSGI process isolation, and credential hygiene).
