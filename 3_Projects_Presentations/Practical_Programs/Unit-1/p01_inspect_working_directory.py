"""P01: Inspecting the Python Working Directory and Environment.

Recommended Unit 1 practical aligned with subtopics 1.3.1 & 1.4.2.
Run from repository root:
    python 3_Projects_Presentations/Practical_Programs/Unit-1/p01_inspect_working_directory.py
"""

from __future__ import annotations

import os
import platform
from pathlib import Path


def inspect_environment(base_dir: Path | None = None) -> dict[str, str | bool]:
    """Return working directory, OS metadata, and datasets directory status."""
    cwd = Path(base_dir) if base_dir is not None else Path(os.getcwd())
    datasets_dir = cwd / "datasets"
    return {
        "cwd": str(cwd.resolve()),
        "os": f"{platform.system()} {platform.release()}",
        "python_version": platform.python_version(),
        "datasets_exists": datasets_dir.exists(),
        "datasets_abs_path": str(datasets_dir.resolve()),
    }


def main() -> None:
    info = inspect_environment()
    print("=== P01: Python Working Directory Inspection ===")
    for key, value in info.items():
        print(f"{key}: {value}")


if __name__ == "__main__":
    main()
