# Unit 4 Recommended Practical Programs (`P31`–`P40`)

> **Disclaimer:** These 10 programs are project-authored recommended practical exercises aligned with Unit 4 (`4.1`–`4.4`). They are supplementary exercises, not an official university-prescribed practical list.

## Security & Server Execution Defaults

- Flask development servers (`app.run()` / `make_server`) bind strictly to localhost (`127.0.0.1`) with `debug=False`.
- Test suites use Flask's non-blocking `app.test_client()` or bounded localhost `make_server("127.0.0.1", 0, app)` threads with guaranteed `shutdown()` teardown.
- Supported Python versions: `3.10`–`3.14` (verified on Python `3.14.4`, `Flask 3.1.3`, `requests 2.34.2`, `scikit-learn 1.10.0`).

## Running Standalone

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python p31_basic_flask_application.py
python p40_end_to_end_api_client_csv.py
```
