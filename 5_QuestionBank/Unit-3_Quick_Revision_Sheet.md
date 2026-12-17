# Unit 3 Quick Revision Sheet — Integrating ML Models with Cloud Data

> **Exam Focus:** Subtopics `3.1.1` – `3.4.3` | **CO:** `CO4`

## 1. Core Concepts at a Glance

- **Cloud Data Access (`3.1.1`–`3.1.3`):** Mounted Drive (`/content/drive/MyDrive/`), signed object URLs, and local offline fallback paths. Wrap remote fetches with encoding (`utf-8`), timeout, HTTP status checks, and provenance metadata.
- **Chunking & Memory (`3.1.3`):** `pd.read_csv(path, chunksize=k)` yields `ceil(N / k)` slices (`TextFileReader`) inside one Python host. Reduces peak RAM alongside `usecols` & compact `dtype`s—**NOT** distributed cluster computing like Spark.
- **Inference Preprocessing (`3.2.1`–`3.2.3`):** Coerce numeric inputs, verify `np.isfinite()`, enforce positive domain bounds, slice `df[FEATURE_COLUMNS]` in exact training order, and quarantine corrupt rows rather than dropping features or crashing blindly.
- **StandardScaler Hygiene (`3.2.2`, `3.4.2`):** `z = (x - mean_) / scale_` using **training** `mean_` and `scale_` (`ddof=0`; zero-variance uses effective divisor `1.0`). **NEVER** call `fit_transform()` on inference data and **NEVER** manually scale before a `Pipeline` that already scales!
- **Chunked Batch Prediction (`3.3.1`–`3.3.3`):** Load trusted `.joblib` artifact once before looping; chunk `0` writes `mode='w', header=True`, chunks `1+` append with `mode='a', header=False`, always `index=False`. Stage in `.tmp` and `os.replace()` for atomicity. Chunked & full-pass scoring agree identically.

## 2. Five Mandatory Unit 3 Functions (`3.4.1`–`3.4.3`)

| Function | Package | Key Usage | Common Pitfall |
| :--- | :--- | :--- | :--- |
| `pd.read_csv(path, chunksize=250)` | `pandas` | Stream large CSVs via `TextFileReader` iterator | Exhausting iterator once or omitting `usecols`/`encoding` |
| `df.to_csv(out, mode='a', header=False, index=False)` | `pandas` | Append subsequent prediction chunks cleanly | Repeating CSV headers (`header=True` per chunk) or writing unnamed index |
| `df.apply(fn, axis=1)` / `Series.apply(fn)` | `pandas` | Row/element tier rules (e.g., review flags) | Slower Python loop vs. vectorized column arithmetic on math ops |
| `scaler.transform(X)` | `sklearn` | Apply fitted training `mean_` & `scale_` | Unfitted instance raises `NotFittedError`; refitting leaks/collapses rows |
| `pipeline.predict(df[FEATURES])` | `sklearn` | Return `(n_rows,)` predicted labels in order | Length mismatch if filtering bad rows without aligning output DataFrame |
