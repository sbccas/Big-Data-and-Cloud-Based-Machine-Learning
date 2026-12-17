# Unit 2 Question Bank & Viva Preparation (Supplementary)

> **Subject:** 603 — Big Data and Cloud-Based Machine Learning  
> **Unit:** Unit – 2: Deploying Machine Learning Models (`2.1`–`2.4`)  
> **Note:** Supplementary study & exam practice material aligned with VNSGU syllabus subtopics `2.1.1`–`2.4.3`. These quantities and questions are project-authored, not an official university examination paper.

---

## Part A — Short-Answer Questions (20 Questions, 2–3 Marks Style)

1. **(2.1.1)** Define Machine Learning model deployment and explain why notebook accuracy alone is insufficient.
2. **(2.1.1)** Distinguish between offline batch prediction and online real-time prediction.
3. **(2.1.2)** State four differences between the ML training phase and the deployment phase.
4. **(2.1.2)** Why must `StandardScaler` never be re-fitted on new inference records?
5. **(2.1.2)** What is the difference between a development environment and a deployment environment?
6. **(2.1.3)** List the eight stages of the ML deployment workflow in order.
7. **(2.1.3)** What is a model artifact, and what companion metadata should accompany it?
8. **(2.2.1)** Define serialization and deserialization in Python Machine Learning.
9. **(2.2.1)** Which learned attributes inside a fitted `LogisticRegression` and `StandardScaler` are preserved during serialization?
10. **(2.2.2)** Why must `pickle.dump()` and `pickle.load()` use `"wb"` and `"rb"` file modes instead of `"w"` and `"r"`?
11. **(2.2.2)** What does `protocol=pickle.HIGHEST_PROTOCOL` do?
12. **(2.2.3)** Explain how `joblib.dump()` differs from `pickle.dump()` when handling compression and file paths.
13. **(2.2.3)** Why is it inaccurate to claim that Joblib is *always* smaller or faster than Pickle?
14. **(2.2.2/2.2.3)** State the critical security risk of deserializing untrusted `.pkl` or `.joblib` files.
15. **(2.3.1)** How does a Scikit-learn `Pipeline` prevent training-serving preprocessing skew?
16. **(2.3.2)** How do you verify round-trip prediction equivalence after restoring a serialized model?
17. **(2.3.3)** List four input validation checks required before passing new CSV data to `predict()`.
18. **(2.4.1)** Which exception occurs if `pickle.load()` reads a truncated or 0-byte file?
19. **(2.4.3)** How do columns of `model.predict_proba(X)` relate to `model.classes_`?
20. **(2.4.3)** Do all Scikit-learn classifiers implement `predict_proba()`? Give a counterexample.

---

## Part B — Long-Answer Questions (12 Questions, 5–7 Marks Style)

1. **(2.1.1–2.1.2)** Explain the need for ML model deployment in real-world software and contrast training, validation, testing, and deployment across inputs, preprocessing, compute profiles, and outputs.
2. **(2.1.3)** Illustrate the complete end-to-end ML deployment workflow with a neat diagram and describe the role of artifacts, schemas, and dependency reproducibility.
3. **(2.2.1–2.2.2)** Explain model serialization using Python `pickle`, covering object state persistence, `"wb"`/`"rb"` modes, Pickle protocols, common exceptions, and security hazards.
4. **(2.2.3)** Explain model persistence using `joblib`, covering NumPy array handling, compression levels (`compress`), tradeoffs, and an objective comparison with Pickle.
5. **(2.2.2–2.2.3)** Discuss Python and Scikit-learn version compatibility issues when loading saved models and explain best practices for artifact metadata and safe loading.
6. **(2.3.1)** Write a complete reproducible Python training-and-saving script using Iris, `train_test_split(..., stratify=y, random_state=42)`, `Pipeline(StandardScaler + LogisticRegression)`, evaluation, and `joblib.dump()`.
7. **(2.3.2–2.3.3)** Write an independent Python inference script that loads a trusted serialized pipeline, validates missing/swapped columns and non-finite inputs, and generates predictions on new CSV records.
8. **(2.3.3)** Analyze five common inference errors (`NotFittedError`, feature-order mismatch, extra ID columns, re-fitting scaler, version mismatch) and how to prevent each.
9. **(2.4.1–2.4.2)** Compare `pickle.dump()`, `pickle.load()`, `joblib.dump()`, and `joblib.load()` with syntax, parameters, return types, and error handling.
10. **(2.4.3)** Explain `predict()` and `predict_proba()` in Scikit-learn with a multi-class example, detailing array shapes, `model.classes_`, uncertain boundary predictions, and why estimated probabilities are not guaranteed correctness.
11. **(2.1–2.4)** Design a two-process CLI deployment architecture (matching Mini Project 1) and explain how saving both `.pkl` and `.joblib` artifacts supports parity verification.
12. **(2.2–2.4)** Explain why accepting arbitrary user-uploaded `.pkl`/`.joblib` files in an application is dangerous and describe safe model-management practices.

---

## Part C — Practical Exam-Style Exercises (10 Prompts)

1. Train an Iris `LogisticRegression` pipeline (`random_state=42`) and print confusion matrix and test accuracy.
2. Intentionally trigger and catch `sklearn.exceptions.NotFittedError` to contrast unfitted vs. fitted estimators.
3. Save a fitted pipeline using `pickle.dump()` (`"wb"`) and inspect its file size in bytes.
4. Load a trusted `.pkl` file using `pickle.load()` (`"rb"`) and predict `[5.1, 3.5, 1.4, 0.2]`.
5. Save a pipeline with `joblib.dump(..., compress=0)` and `compress=3` and compare byte sizes locally.
6. Load a trusted `.joblib` artifact and verify `max(|orig_probs - rest_probs|) == 0.0`.
7. Write an input validator that rejects a DataFrame containing `NaN` or negative measurements (`<= 0`).
8. Reorder columns of an unsorted DataFrame to match `FEATURE_COLUMNS` before calling `predict()`.
9. Print each sample's predicted label alongside `{cls: prob}` mapped using `zip(model.classes_, probs[i])`.
10. Train `LinearSVC` on Iris and programmatically verify `hasattr(svc, "predict_proba") == False`.

---

## Part D — Viva Voce Questions with Public Self-Study Answers (20 Questions)

1. **Q:** *What is model deployment?* **A:** Making a trained model available outside its training script/notebook to score unseen inputs in real applications.
2. **Q:** *What is inference?* **A:** Running a frozen, already-fitted model (`predict()` / `predict_proba()`) on new data.
3. **Q:** *Should you call `fit()` during deployment?* **A:** No; deployment reuses fitted parameters via `predict()` and `transform()`.
4. **Q:** *Why wrap `StandardScaler` inside a `Pipeline`?* **A:** It bundles training scaling statistics with the classifier so inference uses the exact same scaling automatically.
5. **Q:** *What does `pickle.dump()` write—text or binary bytes?* **A:** Binary bytes (requiring `"wb"` mode).
6. **Q:** *What error occurs if you pass `"w"` to `open()` for `pickle.dump()`?* **A:** `TypeError: write() argument must be str, not bytes`.
7. **Q:** *What does `pickle.HIGHEST_PROTOCOL` mean?* **A:** The newest Pickle protocol version supported by the running Python interpreter.
8. **Q:** *Does `joblib.dump()` require opening a file manually with `open()`?* **A:** No, it accepts a string or `Path` directly (though binary handles also work).
9. **Q:** *What does `compress=3` do in `joblib.dump()`?* **A:** Applies zlib compression level 3, shrinking disk footprint at modest CPU cost.
10. **Q:** *Is Joblib always faster and smaller than Pickle?* **A:** No—for small models uncompressed Joblib can be larger than Pickle; performance depends on payload and settings.
11. **Q:** *Can `joblib.load()` safely open untrusted model files from strangers?* **A:** No. Both `pickle.load()` and `joblib.load()` can execute arbitrary code from malicious files.
12. **Q:** *Why save a JSON metadata file next to `.joblib`?* **A:** To record Python/Scikit-learn versions, feature ordering, `classes_`, and evaluation metrics.
13. **Q:** *What warning appears if Scikit-learn versions differ between save and load?* **A:** `InconsistentVersionWarning`.
14. **Q:** *What exception occurs if you call `predict()` on a 1D list `[5.1, 3.5, 1.4, 0.2]`?* **A:** `ValueError` expecting a 2D array `(n_samples, n_features)`.
15. **Q:** *What does `predict()` return vs. `predict_proba()`?* **A:** `predict()` returns 1D predicted labels; `predict_proba()` returns a 2D matrix of estimated class probabilities.
16. **Q:** *How do you know which class corresponds to column 0 of `predict_proba()`?* **A:** Check `model.classes_[0]`.
17. **Q:** *What do the probabilities in one row of `predict_proba()` sum to?* **A:** Approximately `1.0`.
18. **Q:** *Does `LinearSVC` support `predict_proba()`?* **A:** No (`hasattr(LinearSVC(), "predict_proba")` is `False`).
19. **Q:** *Does a `0.98` predicted probability guarantee the prediction is factually right?* **A:** No—it is a model confidence estimate, not guaranteed truth.
20. **Q:** *Why do we verify round-trip parity after saving and loading?* **A:** To confirm the restored artifact produces identical labels and probabilities to the original fitted pipeline.
