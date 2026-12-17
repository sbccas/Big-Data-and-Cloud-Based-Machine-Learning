# Unit 2 Recommended Practical Programs (`P11`–`P20`)

> **Disclaimer:** These 10 programs are project-authored recommended practical exercises aligned with Unit 2 (`2.1`–`2.4`). They are supplementary exercises, not an official university-prescribed practical list.

## Supported Environment & Compatibility

- **Python:** `3.10` – `3.14` (verified locally on **Python `3.14.4`** with `scikit-learn 1.10.0`, `pandas 3.1.2`, `numpy 2.5.5`, `joblib 1.6.0`).
- **Google Colab:** Compatible with Google Colab runtimes (typically Python `3.10`–`3.12`) where `scikit-learn`, `pandas`, `numpy`, and `joblib` are pre-installed. Always train and deserialize `.pkl`/`.joblib` artifacts within the **same** Python / Scikit-learn major-minor version family.
- **Standalone Portability:** None of `P11`–`P20` import `scripts/cloudml_ml.py` or require repository-specific absolute paths. Practicals `P18`–`P20` resolve `datasets/iris_new_samples.csv`, sibling `iris_new_samples.csv`, or fall back cleanly to embedded deterministic Iris samples if executed alone in a separate folder.

## Security & Artifact Notes

- Serialization practicals (`P13`–`P17`, `P20`) generate trusted local artifacts automatically inside temporary directories so no external or untrusted `.pkl`/`.joblib` files are ever loaded.
- Never run `pickle.load()` or `joblib.load()` on untrusted files.

## Running Standalone (Extracted Student Package)

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python p11_train_classification_model.py
python p20_reusable_model_pipeline.py
```

## Running Inside the Repository

```powershell
.\.venv\Scripts\python.exe 3_Projects_Presentations\Practical_Programs\Unit-2\p11_train_classification_model.py
.\.venv\Scripts\pytest.exe tests\ -v
```
