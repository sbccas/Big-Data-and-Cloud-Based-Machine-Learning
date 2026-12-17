# Unit 1 Assignment — Cloud Platforms, Storage & Colab Workflows (Supplementary)

> **Subject:** 603 — Big Data and Cloud-Based Machine Learning  
> **Unit:** Unit – 1: Cloud Platforms and Big Data Storage (`1.1`–`1.4`)  
> **Recommended Submission Format:** Structured PDF/Markdown report + runnable `.py` or `.ipynb` file.

---

## Section 1 — Conceptual Analysis (CO1)

1. **Cloud Comparison Brief (`1.1.1`–`1.1.3`):** Prepare a structured comparison table contrasting AWS, Google Cloud, and Microsoft Azure across object storage, compute VMs, and managed ML notebook services. Justify which option suits a student prototyping a Pandas + Scikit-learn model on a 5 GB dataset.
2. **Storage Architecture Diagram (`1.2.1`–`1.2.3`):** Draw an architecture diagram showing how a 10 GB CSV dataset is uploaded into cloud object storage, conceptually partitioned and replicated across availability zones, and accessed securely via IAM or pre-signed URLs.

---

## Section 2 — Practical Coding Tasks (CO2)

Use the repository's sample datasets (`datasets/cloud_storage_inventory.csv`, `datasets/cloud_ml_jobs.json`, `datasets/student_cloud_notes.txt`, `datasets/sensor_telemetry_large_sample.csv`) or upload them to a dedicated `MyDrive/Subject_603/datasets/` folder in Google Drive.

1. **Task A (`drive.mount()`, `os.listdir()`):** Write a Colab-compatible script (with `try/except ImportError` local fallback) that mounts Drive, lists all files in the dataset folder, and prints only `.csv` and `.json` filenames.
2. **Task B (`open()`):** Read `student_cloud_notes.txt` using `with open(..., "r", encoding="utf-8")`, count the number of lines and words, and display the text cleanly.
3. **Task C (`read_csv()`, `read_json()`):**
   - Load `cloud_storage_inventory.csv` with `pd.read_csv()` and compute total `size_mb` per `cloud_provider`.
   - Load `cloud_ml_jobs.json` with `pd.read_json()` and filter workloads where `status == "completed"`.
   - Stream `sensor_telemetry_large_sample.csv` using `chunksize=100` and report the average `cpu_pct` across all 500 rows.

---

## Evaluation Checklist (Supplementary Rubric)

- Accurate syllabus terminology and clear distinction between ephemeral `/content/` and persistent Drive/cloud storage.
- Proper `with open(...)` context-manager usage and OS-safe path joining (`os.path.join`).
- Reproducible outputs with zero hardcoded secrets or private OAuth tokens.
