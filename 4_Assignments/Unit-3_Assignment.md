# Unit 3 Assignment — Cloud Datasets, Preprocessing & Batch Prediction (Supplementary)

> **Subject:** 603 — Big Data and Cloud-Based Machine Learning  
> **Unit:** Unit – 3: Integrating ML Models with Cloud Data (`3.1`–`3.4`)  
> **Course Outcome:** `CO4`

---

## Section 1 — Conceptual & Architectural Tasks

1. **Cloud Dataset Ingestion & Memory Management (`3.1.1`–`3.1.3`):** Explain how accessing datasets via mounted Google Drive (`/content/drive/MyDrive/`), public HTTPS CSV URLs, and cloud object storage differ in access control and reliability. Clearly contrast single-host `pd.read_csv(..., chunksize=...)` streaming with distributed big data frameworks (such as Apache Spark).
2. **Inference Preprocessing & Data Leakage (`3.2.1`–`3.2.3`):** Prove mathematically why calling `StandardScaler().fit_transform(X_new)` during prediction causes catastrophic inference skew, and contrast double-scaling errors when a fitted `Pipeline` already embeds `StandardScaler`.

---

## Section 2 — Practical Coding Tasks

Using the trained Iris pipeline (`StandardScaler` + `LogisticRegression`, `random_state=42`) and deterministic Unit 3 datasets (`datasets/iris_batch_valid.csv`, `datasets/iris_batch_with_errors.csv`, `datasets/iris_cloud_batch_1000.csv`):

1. **Task A (`pd.read_csv()`, `StandardScaler().transform()`):** Implement explicit numeric schema validation that isolates corrupted rows from `iris_batch_with_errors.csv` into an error log/table without silently dropping required columns or corrupting valid predictions.
2. **Task B (`chunksize`, `predict()`, `DataFrame.to_csv()`):** Execute chunked prediction over `iris_cloud_batch_1000.csv` using `chunksize=250` (`mode="w", header=True` on chunk 1; `mode="a", header=False` on subsequent chunks, `index=False`) into a temporary file followed by atomic `os.replace()`.
3. **Task C (Chunked vs. Full-Pass Equivalence & `apply()` vs. Vectorization):** Verify bit-for-bit prediction equivalence between single-pass and chunked scoring (`250`-row chunks), compute a confidence review tier using `apply()`, and measure vectorized column arithmetic versus `apply(axis=1)` on 1,000 rows locally.

---

## Assessment Rubric (Supplementary)

| Criterion | Weight | Expectation |
| :--- | :---: | :--- |
| Cloud Data Access & Memory Concepts | 25% | Accurate Google Drive/cloud distinction, honest Pandas vs. distributed computing boundary, explicit provenance hygiene |
| Preprocessing Consistency & Leakage Prevention | 30% | Reuses fitted scaler / Pipeline properly; rejects NaN/Inf/string/negative inputs cleanly without column-order drift |
| Chunked Batch Inference & Atomic CSV Export | 30% | Zero duplicate headers across chunks, exact equivalence with full-pass inference, safe atomic output replacement |
| Vectorization & Reproducibility | 15% | Vectorized vs. `apply()` benchmark clearly labeled local/environment-dependent; deterministic relative paths |
