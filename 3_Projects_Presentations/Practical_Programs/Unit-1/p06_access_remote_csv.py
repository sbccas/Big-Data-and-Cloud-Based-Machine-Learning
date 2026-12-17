"""P06: Accessing a Public Remote CSV File via HTTP.

Recommended Unit 1 practical aligned with subtopics 1.2.3 & 1.4.3.
Demonstrates reading an HTTP CSV URL using a deterministic local HTTP test server
so offline classroom labs and automated tests run reliably without external network dependence.
"""

from __future__ import annotations

import functools
import http.server
import socketserver
import threading
from pathlib import Path
import pandas as pd


class _QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format: str, *args: object) -> None:
        return


def fetch_csv_from_local_http_fixture(
    datasets_dir: str | Path = "datasets",
    filename: str = "cloud_storage_inventory.csv",
) -> pd.DataFrame:
    """Serve datasets_dir on an ephemeral localhost port and load CSV via HTTP URL."""
    handler = functools.partial(_QuietHandler, directory=str(Path(datasets_dir).resolve()))
    with socketserver.TCPServer(("127.0.0.1", 0), handler) as httpd:
        port = httpd.server_address[1]
        thread = threading.Thread(target=httpd.serve_forever, daemon=True)
        thread.start()
        try:
            url = f"http://127.0.0.1:{port}/{filename}"
            df = pd.read_csv(url)
            return df
        finally:
            httpd.shutdown()


def main() -> None:
    df = fetch_csv_from_local_http_fixture()
    print("=== P06: Accessing Remote HTTP CSV via pandas.read_csv() ===")
    print(f"Loaded {len(df)} rows and {len(df.columns)} columns over HTTP.")
    print(df[["dataset_id", "cloud_provider", "public_access"]].head(4).to_string(index=False))


if __name__ == "__main__":
    main()
