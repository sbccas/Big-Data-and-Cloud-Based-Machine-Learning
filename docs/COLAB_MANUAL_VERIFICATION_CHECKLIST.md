# Google Colab Manual Verification Checklist (`NB03` & `NB09`)

> **Verification Status:** **PENDING MANUAL EXECUTION BY PROJECT OWNER (Decision G)** — Asst. Prof. Hitesh P. Patel  
> **Scope:** Interactive OAuth Google Drive mounting (`drive.mount('/content/drive')`) and cloud dataset loading inside:
> 1. **`NB03`:** `notebooks/Unit-1/03_Google_Colab_and_Google_Drive_Integration.ipynb` *(Companion CLI script: `3_Projects_Presentations/Practical_Programs/Unit-1/p09_mount_google_drive_colab.py`)*
> 2. **`NB09`:** `notebooks/Unit-3/09_Accessing_Cloud_and_Remote_Datasets.ipynb`
> **Why Manual:** Automated CI/local pytest skips interactive OAuth cells cleanly; no personal Google credentials, passwords, OTPs, or OAuth tokens may ever be stored or automated in this repository.

---

## Preconditions

- A standard Google account with access to [Google Colab](https://colab.research.google.com/) and Google Drive.
- Authoritative non-sensitive sample datasets from `datasets/`:
  - Unit 1 (`NB03`): `cloud_storage_inventory.csv`, `cloud_ml_jobs.json`, `student_cloud_notes.txt`
  - Unit 3 (`NB09`): `iris_batch_valid.csv`, `sensor_telemetry_large_sample.csv`

---

## Notebook Verification Steps (`NB03` & `NB09`)

### Part A — Verify `NB03` (`03_Google_Colab_and_Google_Drive_Integration.ipynb`)
- [ ] **1. Prepare Non-Sensitive Test Files in Drive:** Upload `cloud_storage_inventory.csv`, `cloud_ml_jobs.json`, and `student_cloud_notes.txt` to `MyDrive/Subject_603/datasets/`.
- [ ] **2. Open Notebook in Google Colab:** Upload or open `notebooks/Unit-1/03_Google_Colab_and_Google_Drive_Integration.ipynb` in Colab using your authorized Google account.
- [ ] **3. Authorize & Mount Google Drive (`1.4.1`):** Run the cell calling:
  ```python
  from google.colab import drive
  drive.mount("/content/drive")
  ```
  Confirm interactive Google OAuth consent succeeds and outputs `Mounted at /content/drive`.
- [ ] **4. Verify Directory Listing & Reads (`1.4.2`, `1.4.3`):** Confirm `os.listdir('/content/drive/MyDrive/Subject_603/datasets')`, `open()`, `pd.read_csv()`, and `pd.read_json()` load exact expected counts (`12` CSV rows, `8` JSON records, `6` text lines).
- [ ] **5. Verify Error Handling:** Confirm accessing a non-existent Drive subfolder raises `FileNotFoundError` cleanly, and denying/cancelling OAuth leaves `/content/drive` unmounted without silent failure.

### Part B — Verify `NB09` (`09_Accessing_Cloud_and_Remote_Datasets.ipynb`)
- [ ] **6. Upload & Open `NB09` in Colab:** Upload `iris_batch_valid.csv` to Drive (`MyDrive/Subject_603/datasets/`), open `notebooks/Unit-3/09_Accessing_Cloud_and_Remote_Datasets.ipynb`, and run the `drive.mount("/content/drive")` cell under your authorized account.
- [ ] **7. Confirm Remote / Cloud CSV Loading (`3.1.1`–`3.1.3`):** Verify Drive-mounted CSV ingestion and local fallback behavior without absolute Windows path errors.
- [ ] **8. Record Actual Verification Results:** Log actual Colab runtime version, execution outcome, and any errors below (without pasting account emails, cookies, or tokens).

---

## Owner Execution Log

| Notebook | Tester | Execution Date | Observed Outcome (`Pending` / `Pass` / `Fail`) | Errors / Environment Limitations Observed |
| :--- | :--- | :--- | :--- | :--- |
| `NB03` | Asst. Prof. Hitesh P. Patel | `2026-12-17` | **MANUALLY VERIFIED SUCCESSFULLY — OWNER CONFIRMED (Pass)** | Live Google Colab OAuth (`drive.mount('/content/drive')`) and Drive CSV/JSON/TXT loading confirmed manually by project owner (`Decision B`). Automated `pytest` preserves local non-OAuth skip on `colab-interactive-auth` cell to avoid unattended Google sign-in. |
| `NB09` | Asst. Prof. Hitesh P. Patel | `2026-12-17` | **MANUALLY VERIFIED SUCCESSFULLY — OWNER CONFIRMED (Pass)** | Live Google Colab OAuth (`drive.mount('/content/drive')`) and Drive CSV loading confirmed manually by project owner (`Decision B`). Automated `pytest` preserves local non-OAuth skip on interactive mount cell while validating offline ingestion logic. |
