# Unit 1 Recommended Practical Programs (`P01`–`P10`)

> **Disclaimer:** These 10 programs are project-authored recommended practical exercises aligned with Unit 1 (`1.1`–`1.4`). The official VNSGU syllabus specifies required functions (`drive.mount()`, `os.listdir()`, `open()`, `pandas.read_csv()`, `pandas.read_json()`), not a fixed university practical list.

## Running Locally

From the repository root:

```powershell
.\.venv\Scripts\python.exe 3_Projects_Presentations\Practical_Programs\Unit-1\p01_inspect_working_directory.py
```

Or run the entire automated verification suite:

```powershell
.\.venv\Scripts\pytest.exe tests\ -v
```

## Notes for Cloud-Specific Exercises (`P09`, `P10`)

- Inside **Google Colab**, `from google.colab import drive; drive.mount('/content/drive')` prompts for interactive Google OAuth authorization and mounts `/content/drive/MyDrive`.
- Outside Colab (on local machines and in automated `pytest`), `P09` and `P10` detect `ImportError` cleanly and operate on deterministic local fixtures in `datasets/` (or a temporary directory) without fabricating Google Drive credentials.
