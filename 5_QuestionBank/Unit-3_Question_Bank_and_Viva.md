# Unit 3 Question Bank & Viva Preparation (Supplementary)

> **Subject:** 603 — Big Data and Cloud-Based Machine Learning  
> **Unit:** Unit – 3: Integrating ML Models with Cloud Data (`3.1`–`3.4`)  
> **Note:** Supplementary study & exam practice material aligned with VNSGU syllabus subtopics `3.1.1`–`3.4.3`. These quantities and questions are project-authored, not an official university examination paper.

---

## Part A — Short-Answer Questions (20 Questions, 2–3 Marks Style)

1. **(3.1.1)** Write the Google Colab mount path created by `drive.mount('/content/drive')` and explain why scripts benefit from a local fallback path.
2. **(3.1.1)** Contrast accessing files in mounted Google Drive versus retrieving objects from cloud buckets (S3/GCS).
3. **(3.1.2)** List three operational risks when loading datasets directly from public remote HTTPS URLs.
4. **(3.1.2)** What fields should be documented in dataset provenance metadata?
5. **(3.1.3)** Why can an uncompressed `500 MB` CSV exceed `500 MB` of RAM when loaded into a Pandas DataFrame?
6. **(3.1.3)** Write the formula for the total number of chunks produced by `pd.read_csv(..., chunksize=k)` over `N` rows.
7. **(3.1.3)** Why is Pandas `chunksize` streaming NOT equivalent to distributed Big Data engines like Apache Spark?
8. **(3.2.1)** Identify four common data quality issues checked before running batch inference on cloud CSVs.
9. **(3.2.1)** What happens if an incoming CSV reverses feature columns before passing raw `.to_numpy()` into `predict()`?
10. **(3.2.2)** Write the mathematical formula used by `StandardScaler.transform()`, defining `mean_` and `scale_`.
11. **(3.2.2)** How does `StandardScaler` avoid division by zero if a training feature has zero variance?
12. **(3.2.2)** Why must `fit_transform()` NEVER be invoked on inference inputs?
13. **(3.2.3)** Explain double-scaling skew when calling `scaler.transform()` manually in front of a fitted Scikit-learn `Pipeline`.
14. **(3.2.3)** How do `np.isfinite()` and `pd.to_numeric(..., errors='coerce')` complement each other?
15. **(3.3.1)** Why should a batch scoring job deserialize the trusted `.joblib` pipeline once before iterating chunks?
16. **(3.3.2)** How must `to_csv()` flags (`mode` and `header`) change between chunk `0` and chunk `1+`?
17. **(3.3.2)** Why do batch pipelines write predictions to a temporary file before calling `os.replace()`?
18. **(3.3.3)** List five essential columns for an auditable batch prediction output CSV.
19. **(3.4.1)** Why is `df.to_csv(out, index=False)` preferred over the default `df.to_csv(out)`?
20. **(3.4.1)** Contrast `DataFrame.apply()` with vectorized Pandas/NumPy arithmetic on 100,000 rows.

---

## Part B — Long-Answer Questions (12 Questions, 5–7 Marks Style)

1. **(3.1.1–3.1.3)** Explain cloud dataset ingestion workflows comparing mounted Google Drive, authenticated cloud object storage, and local offline fixtures. Include memory optimization strategies (`usecols`, compact `dtype`, `chunksize`) and clarify single-machine streaming limits vs. distributed systems.
2. **(3.1.2)** Discuss authentication, network latency, timeouts, HTTP error handling, and dataset provenance for reliable remote CSV/JSON ingestion in Python.
3. **(3.2.1–3.2.2)** Analyze inference-time preprocessing and feature scaling. Derive how re-fitting `StandardScaler` on single rows or small batches causes data leakage and prediction collapse, and show how fitted training attributes (`mean_`, `scale_`) eliminate skew.
4. **(3.2.3)** Design a defensive schema validation pipeline for `datasets/iris_batch_with_errors.csv` that verifies exact feature ordering, coerces non-numeric tokens, checks finite/positive constraints, and isolates bad rows without breaking valid predictions.
5. **(3.3.1–3.3.2)** Explain the end-to-end architecture of a chunked batch inference job, covering once-at-startup trusted artifact restoration, chunk loop invariance, non-duplicate CSV header management, atomic file replacement, and equivalence testing against full-pass scoring.
6. **(3.3.3)** Discuss batch output persistence, `model_version` tagging, non-overwrite safeguards, traceability IDs, and safe operational logging (without logging credentials or raw PII).
7. **(3.4.1)** Explain `pandas.read_csv()`, `DataFrame.to_csv()`, and `DataFrame.apply()` / `Series.apply()` with syntax, key parameters, return values, vectorized alternatives, and common exceptions.
8. **(3.4.2)** Provide a complete explanation of `StandardScaler().transform()`, contrasting `ddof=0` vs. Pandas `ddof=1`, `NotFittedError`, zero-variance handling, and `Pipeline` integration.
9. **(3.4.3)** Explain `predict()` on large batch DataFrames, tracing input shape `(n, 4)`, output shape `(n,)`, alignment bugs when filtering invalid rows, and classroom benchmarks vs. production scale realities.
10. **(3.1–3.4)** Walk through Mini Project 2 (`train_model.py` + `batch_predict.py`) as an integrated Unit 3 workflow and explain how it handles both valid (`1,000`-row) and dirty CSVs.

---

## Part C — Practical Exam-Style Exercises (10 Prompts)

1. Read `datasets/iris_cloud_batch_1000.csv` in chunks of `chunksize=250` and print each chunk's index and row count.
2. Intentionally read a 10-row CSV with `usecols=['sepal_length_cm', 'petal_length_cm']` and compare `memory_usage(deep=True)` against full loading.
3. Trigger `NotFittedError` by calling `StandardScaler().transform(...)` before `fit()`, then fix it using training parameters.
4. Demonstrate inference skew experimentally by comparing predictions with a saved training scaler vs. calling `fit_transform()` on a 1-row batch.
5. Write a validator isolating invalid rows (strings, `NaN`, `Inf`, `<= 0`) from `datasets/iris_batch_with_errors.csv` into an error CSV.
6. Verify zero-variance protection on a synthetic constant column in `StandardScaler` and confirm finite output `0.0`.
7. Write chunked batch predictions incrementally using `mode='w', header=True` then `mode='a', header=False`, and re-read to verify exact row count and single header.
8. Measure local execution time comparing `apply(axis=1)` vs. vectorized `df['sepal_length_cm'] * df['sepal_width_cm']` over 1,000 rows.
9. Verify bit-for-bit prediction equivalence between single-pass and `chunksize=250` scoring on `datasets/iris_cloud_batch_1000.csv`.
10. Add a confidence tier column (`High` / `Review`) using `Series.apply()` and export clean results with `to_csv(..., index=False)`.

---

## Part D — Viva Voce Questions with Public Self-Study Answers (20 Questions)

1. **Q:** *Where does `drive.mount('/content/drive')` place Google Drive files?* **A:** Under `/content/drive/MyDrive/`.
2. **Q:** *What does `pd.read_csv(path, chunksize=250)` return?* **A:** A `TextFileReader` iterator yielding DataFrames of up to 250 rows each.
3. **Q:** *How many chunks are in 1,000 rows with `chunksize=300`?* **A:** `ceil(1000 / 300) = 4` chunks (`300, 300, 300, 100`).
4. **Q:** *Does Pandas `chunksize` execute across multiple cloud servers?* **A:** No—it reduces RAM on one host by reading slices sequentially.
5. **Q:** *Which `read_csv()` arguments cut memory most before modeling?* **A:** `usecols` (drop unneeded columns) and compact `dtype` (e.g., `float32`).
6. **Q:** *What is the `StandardScaler` transform formula?* **A:** `z = (x - mean_) / scale_`.
7. **Q:** *Why must you never call `fit_transform()` on new test/prediction data?* **A:** It replaces training statistics with new-batch statistics, causing data leakage and prediction collapse (all zeros on a single row).
8. **Q:** *What divisor does `StandardScaler` use if a training column has variance `0`?* **A:** `1.0`, avoiding division by zero or `NaN`.
9. **Q:** *What happens if you scale `X` before calling `pipeline.predict(X)` when `pipeline` already includes `StandardScaler`?* **A:** Double-scaling skew corrupts predictions.
10. **Q:** *How do you keep row order safe if CSV columns arrive swapped?* **A:** Explicitly select/reorder `df[FEATURE_COLUMNS]` by name before inference.
11. **Q:** *What exception occurs on `StandardScaler().transform(X)` before fitting?* **A:** `NotFittedError`.
12. **Q:** *What does `np.isfinite()` catch beyond `.isna()`?* **A:** Positive and negative infinity (`inf`, `-inf`).
13. **Q:** *Why load the `.joblib` model outside the chunk loop?* **A:** To avoid redundant disk reads and deserialization latency on every batch.
14. **Q:** *What happens if every chunk writes CSV with `header=True`?* **A:** Repeated header strings corrupt the CSV rows inside the file.
15. **Q:** *Why pass `index=False` to `to_csv()`?* **A:** To omit Pandas' extra unnamed integer index column.
16. **Q:** *Why write batch outputs to a `.tmp` file then `os.replace()`?* **A:** So mid-run failures never leave a half-written corrupted destination file.
17. **Q:** *Should chunked scoring give different answers from full-file scoring?* **A:** No—row-independent inference produces identical labels and probabilities in identical row order.
18. **Q:** *Is `df.apply()` usually faster than vectorized NumPy/Pandas column math?* **A:** No; `apply()` loops in Python, whereas vectorized expressions run in compiled C loops.
19. **Q:** *Why include `model_version` in batch prediction CSVs?* **A:** To audit exactly which model artifact generated historical predictions.
20. **Q:** *What happens if you filter 2 invalid rows from 10 and assign the 8 predictions back onto the 10-row DataFrame?* **A:** Pandas raises a length-mismatch `ValueError`; always assign predictions onto the aligned valid subset.
