# Unit 1 Quick Revision Sheet — Cloud Platforms & Big Data Storage

> **Exam Focus:** Subtopics `1.1.1` – `1.4.3` | **COs:** `CO1`, `CO2`

## 1. Core Concepts at a Glance

- **Cloud Computing (`1.1.1`):** On-demand internet delivery of compute, storage, and ML platforms with virtualization, resource pooling, rapid elasticity, and metered usage.
- **Advantages for Big Data & ML (`1.1.2`):** Elastic RAM/GPU/TPU scaling, decoupling persistent storage from temporary compute, multi-zone durability, pre-installed ML stacks, team collaboration.
- **Major Cloud Platforms (`1.1.3`):**
  - **AWS:** Amazon S3 (object storage), EC2 (VMs), SageMaker (ML).
  - **Google Cloud (GCP):** Cloud Storage (GCS), Compute Engine, Google Colab & Vertex AI.
  - **Microsoft Azure:** Azure Blob Storage, Azure VMs, Azure Machine Learning.
- **Cloud & Distributed Storage (`1.2.1`–`1.2.3`):** Object storage uses **buckets/containers**, **object keys**, and **metadata**; distributed nodes use conceptual **partitioning/chunking** and **replication** (implementation varies across providers). Access via Drive mount, IAM SDKs, or time-limited signed URLs.
- **Cloud Notebooks (`1.3.1`–`1.3.3`):** Google Colab runs `.ipynb` files (Code + Markdown cells) inside ephemeral Linux containers (`/content/`). Mount persistent Drive at `/content/drive/MyDrive/` and separate `raw/` vs. `processed/` datasets.

## 2. Five Mandatory Unit 1 Functions (`1.4.1`–`1.4.3`)

| Function | Module / Scope | Key Purpose | Common Pitfall |
| :--- | :--- | :--- | :--- |
| `drive.mount('/content/drive')` | `google.colab.drive` | Mount Google Drive inside Colab | `ModuleNotFoundError` locally; must re-run after runtime reset |
| `os.listdir(path)` | `os` (stdlib) | List filenames & folders as `list[str]` | `FileNotFoundError` if path invalid or Drive unmounted |
| `open(file, mode, encoding='utf-8')` | Built-in | Open text/binary file handle | Use `with open(...)`; `'w'` overwrites existing files |
| `pandas.read_csv(path, ...)` | `pandas` | Load CSV into DataFrame (`usecols`, `nrows`, `chunksize`) | Loading huge CSVs without `chunksize` causes RAM exhaustion |
| `pandas.read_json(path, ...)` | `pandas` | Load JSON into DataFrame (`lines=True` for NDJSON) | Forgetting `lines=True` raises `ValueError: Trailing data` |
