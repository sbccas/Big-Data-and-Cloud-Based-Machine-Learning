# Unit 1 Question Bank & Viva Preparation (Supplementary)

> **Subject:** 603 — Big Data and Cloud-Based Machine Learning  
> **Unit:** Unit – 1: Cloud Platforms and Big Data Storage (`1.1`–`1.4`)  
> **Note:** Supplementary examination preparation aligned with VNSGU syllabus subtopics `1.1.1`–`1.4.3`.

---

## Part A — Short-Answer Questions (2–3 Marks Style)

1. **(1.1.1)** Define cloud computing and list three essential characteristics.
2. **(1.1.2)** Why does decoupling storage from compute reduce cost in Machine Learning projects?
3. **(1.1.3)** Name the object storage and managed ML notebook services offered by AWS, Google Cloud, and Microsoft Azure.
4. **(1.2.1)** Differentiate between local file systems and distributed cloud object storage.
5. **(1.2.2)** Explain the role of buckets, object keys, and metadata in cloud storage.
6. **(1.2.3)** What is a pre-signed URL, and why is it safer than making a private bucket public?
7. **(1.3.1)** Distinguish between Code cells and Markdown cells in Google Colab.
8. **(1.3.2)** What happens to files stored in `/content/` when a Colab runtime disconnects?
9. **(1.3.3)** State three folder-organization or memory-management practices for large datasets in cloud platforms.
10. **(1.4.1)** Write the Python snippet to mount Google Drive inside Google Colab and explain `force_remount=True`.
11. **(1.4.2)** Explain `os.listdir()` and `with open(..., "r", encoding="utf-8")` with a short example.
12. **(1.4.3)** How do `usecols`, `nrows`, and `chunksize` improve `pandas.read_csv()` performance on large files?

---

## Part B — Long-Answer Questions (5–7 Marks Style)

1. **(1.1.1–1.1.3)** Explain cloud computing in detail. Analyze five advantages of cloud platforms for Big Data and Machine Learning, and compare AWS, Google Cloud, and Microsoft Azure with suitable Data Science examples.
2. **(1.2.1–1.2.3)** Describe cloud storage and distributed storage architectures. Explain conceptual partitioning, replication, storage tiers (Hot/Cool/Archive), and secure data access methods (IAM, SDKs, signed URLs, Drive mount).
3. **(1.3.1–1.3.3)** Explain working with cloud-based notebooks using Google Colab. Compare local Jupyter notebooks with Google Colab, illustrate ephemeral vs. persistent mounted storage, and design a clean cloud dataset directory hierarchy.
4. **(1.4.1–1.4.3)** Explain all five Unit 1 practical commands (`drive.mount()`, `os.listdir()`, `open()`, `pandas.read_csv()`, `pandas.read_json()`), including syntax, parameters, expected behavior, and common exceptions (`ModuleNotFoundError`, `FileNotFoundError`, `ValueError`).

---

## Part C — Practical Exam-Style Exercises (Practice Prompts)

1. Write a Python script that lists all `.csv` and `.json` files inside a given dataset directory using `os.listdir()`, prints line counts of a `.txt` note file using `open()`, and loads both a CSV and JSON file into Pandas DataFrames.
2. Write a memory-safe Pandas loader using `pd.read_csv(..., chunksize=100)` to compute the total row count and mean `cpu_pct` across chunks without loading the entire CSV into memory at once.
3. Write a Colab-ready script with a local fallback (`try/except ImportError`) that mounts Google Drive via `drive.mount('/content/drive')` when executed in Colab and falls back to `datasets/` locally.

---

## Part D — Viva Voce Questions with Model Answers

1. **Q:** Why do we need cloud platforms after learning Pandas and PySpark locally in Semester V?  
   **A:** Cloud platforms offer elastic RAM/GPU scaling, durable distributed storage, zero-install shared notebooks, and accessible endpoints beyond a single laptop's hardware ceiling.
2. **Q:** What is the difference between `/content/` and `/content/drive/MyDrive/` in Google Colab?  
   **A:** `/content/` is temporary container storage wiped when the runtime ends; `/content/drive/MyDrive/` maps to persistent Google Drive storage.
3. **Q:** Why use `with open(...) as f:` instead of `f = open(...)`?  
   **A:** The `with` context manager guarantees the file handle closes automatically even if an exception occurs.
4. **Q:** When should you pass `lines=True` to `pandas.read_json()`?  
   **A:** When reading newline-delimited JSON (NDJSON), where each line is an independent JSON object.
5. **Q:** Which exception occurs if you call `os.listdir()` on an unmounted `/content/drive/MyDrive` path?  
   **A:** `FileNotFoundError`.
