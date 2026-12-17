"""P02: Listing Files and Directories with os.listdir().

Recommended Unit 1 practical aligned with subtopic 1.4.2.
"""

from __future__ import annotations

import os
from pathlib import Path


def list_dataset_files(directory: str | Path = "datasets") -> dict[str, list[str]]:
    """List files in directory using os.listdir() and group by extension."""
    target = str(directory)
    entries = sorted(os.listdir(target))
    grouped: dict[str, list[str]] = {"csv": [], "json": [], "txt": [], "other": []}
    for name in entries:
        full_path = os.path.join(target, name)
        if not os.path.isfile(full_path):
            continue
        if name.endswith(".csv"):
            grouped["csv"].append(name)
        elif name.endswith(".json"):
            grouped["json"].append(name)
        elif name.endswith(".txt"):
            grouped["txt"].append(name)
        else:
            grouped["other"].append(name)
    return grouped


def main() -> None:
    grouped = list_dataset_files("datasets")
    print("=== P02: Directory Listing via os.listdir() ===")
    for ext, files in grouped.items():
        print(f"{ext.upper()}: {files}")


if __name__ == "__main__":
    main()
