# Unit 3 Recommended Practical Programs (`P21`–`P30`)

> **Disclaimer:** These 10 programs are project-authored recommended practical exercises aligned with Unit 3 (`3.1`–`3.4`). They are supplementary exercises, not an official university-prescribed practical list.

## Environment & Standalone Portability

- **Supported Python:** `3.10`–`3.14` (verified on Python `3.14.4`, `scikit-learn 1.10.0`, `pandas 3.1.2`, `numpy 2.5.5`, `joblib 1.6.0`).
- **Zero Repo-Local Imports:** None of `P21`–`P30` import `scripts/cloudml_ml.py`. Every script runs standalone from an extracted student ZIP package (`datasets/` resolved cleanly with built-in offline fallbacks).
- **Cloud Notes:** Google Drive `/content/drive` access is documented for manual Google Colab sessions and falls back cleanly offline.

## Running Standalone

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python p21_load_cloud_remote_datasets.py
python p29_chunk_based_batch_prediction.py
```
