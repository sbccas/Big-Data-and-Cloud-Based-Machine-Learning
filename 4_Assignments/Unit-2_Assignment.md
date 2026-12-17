# Unit 2 Assignment — Model Deployment, Serialization & Inference (Supplementary)

> **Subject:** 603 — Big Data and Cloud-Based Machine Learning  
> **Unit:** Unit – 2: Deploying Machine Learning Models (`2.1`–`2.4`)  
> **Course Outcome:** `CO3`

---

## Section 1 — Conceptual & Architectural Tasks

1. **Training vs. Deployment Analysis (`2.1.1`–`2.1.3`):** Draw an 8-stage ML deployment workflow diagram and write a structured table contrasting training and deployment across goals, input data, preprocessing behavior, compute profiles, and failure modes.
2. **Serialization Tradeoffs & Security (`2.2.1`–`2.2.3`):** Compare Pickle and Joblib clearly without assuming one is universally superior. Explain why both `pickle.load()` and `joblib.load()` pose security risks on untrusted artifacts.

---

## Section 2 — Practical Coding Tasks

Using the Iris dataset (`sklearn.datasets.load_iris`) and `datasets/iris_new_samples.csv`:

1. **Task A (`Pipeline`, `pickle.dump()`, `pickle.load()`):** Train a reproducible `Pipeline([("scaler", StandardScaler()), ("classifier", LogisticRegression(max_iter=500, random_state=42))])` on a stratified 80/20 split (`random_state=42`), report test accuracy, serialize to `.pkl` (`"wb"`), restore (`"rb"`), and verify `max(|orig_probs - rest_probs|) == 0.0`.
2. **Task B (`joblib.dump()`, `joblib.load()`):** Save the same pipeline using `joblib.dump(..., compress=0)` and `joblib.dump(..., compress=3)`, record exact observed byte sizes on your machine, and verify restored predictions.
3. **Task C (`predict()`, `predict_proba()`, Schema Validation):** Write a validator checking column names, column order, numeric conversion, finite values, and positive bounds (`> 0`). Score `datasets/iris_new_samples.csv`, print predictions alongside probabilities mapped to `model.classes_`, and explain why `IRIS-07` (`[6.2, 2.8, 4.8, 1.8]`) shows boundary uncertainty.

---

## Assessment Rubric (Supplementary)

| Criterion | Weight | Expectation |
| :--- | :---: | :--- |
| Conceptual Accuracy & Security Awareness | 30% | Accurate training vs. deployment contrast, no data leakage, explicit untrusted-artifact security warning |
| Serialization Implementation (`pickle` / `joblib`) | 30% | Proper `"wb"`/`"rb"` modes, compression test, companion metadata JSON |
| Input Validation & Probability Mapping | 25% | Rejects invalid/missing/NaN inputs cleanly; maps `predict_proba()` strictly to `model.classes_` |
| Reproducibility & Code Quality | 15% | Fixed `random_state=42`, clean relative paths, observed outputs reported |
