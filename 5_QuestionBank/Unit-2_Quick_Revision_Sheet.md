# Unit 2 Quick Revision Sheet — Deploying Machine Learning Models

> **Exam Focus:** Subtopics `2.1.1` – `2.4.3` | **CO:** `CO3`

## 1. Core Concepts at a Glance

- **Model Deployment (`2.1.1`–`2.1.3`):** Packaging a fitted model + preprocessing + metadata so external scripts/apps score new unseen inputs without re-training.
- **Training vs. Deployment (`2.1.2`):** Training calls `fit()`/`fit_transform()` on labeled `(X_train, y_train)`; deployment calls `transform()` + `predict()`/`predict_proba()` on unlabeled `X_new`. **Never re-fit `StandardScaler` on inference data.**
- **Serialization (`2.2.1`–`2.2.3`):** Converting fitted Python objects into binary byte streams (`pickle` or `joblib`) and restoring them later.
  - **Pickle (`2.2.2`):** Built-in stdlib; requires `"wb"` / `"rb"` binary file modes; `protocol=pickle.HIGHEST_PROTOCOL`.
  - **Joblib (`2.2.3`):** Direct path API, array-aware handling, optional `compress=3`. Size/speed depend on object & settings—neither tool is universally superior.
  - **Security (`2.2`):** **Both `pickle.load()` and `joblib.load()` can execute arbitrary code from untrusted files.** Load trusted local artifacts only.
- **Deploying in Python (`2.3.1`–`2.3.3`):** Wrap preprocessing + classifier in `Pipeline`, validate feature names/order/finite positive values, save companion version metadata JSON, and verify round-trip parity (`max(|orig - restored|) == 0.0`).

## 2. Six Mandatory Unit 2 Functions (`2.4.1`–`2.4.3`)

| Function | Package | Key Usage | Common Pitfall |
| :--- | :--- | :--- | :--- |
| `pickle.dump(obj, fh, protocol=...)` | `pickle` | Write binary artifact (`open(..., "wb")`) | Using text `"w"` mode raises `TypeError` |
| `pickle.load(fh)` | `pickle` | Restore trusted artifact (`open(..., "rb")`) | Unsafe on untrusted files; `EOFError` if empty |
| `joblib.dump(obj, path, compress=3)` | `joblib` | Save artifact to path with optional compression | Compression trades CPU time for smaller disk size |
| `joblib.load(path)` | `joblib` | Restore trusted artifact (auto-decompresses) | Unsafe on untrusted files; version mismatch risk |
| `model.predict(X)` | `sklearn` | Return 1D predicted class labels `(n_samples,)` | Passing 1D list instead of 2D array raises `ValueError` |
| `model.predict_proba(X)` | `sklearn` | Return 2D class probabilities `(n_samples, n_classes)` | Map columns via `model.classes_`; absent on `LinearSVC` |
