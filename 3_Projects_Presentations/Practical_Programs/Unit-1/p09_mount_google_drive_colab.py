"""P09: Mounting Google Drive in Colab (with Clean Local Fallback).

Recommended Unit 1 practical aligned with subtopics 1.3.2 & 1.4.1.
Note: Running drive.mount('/content/drive') requires Google Colab interactive OAuth.
Outside Colab, this script cleanly falls back to the local datasets/ folder.
"""

from __future__ import annotations

import os
from pathlib import Path


def resolve_cloud_data_dir(
    colab_subdir: str = "MyDrive/Subject_603/datasets",
    local_fallback: str | Path = "datasets",
) -> tuple[str, str]:
    """Mount Google Drive if running inside Google Colab; otherwise use local fallback."""
    try:
        from google.colab import drive  # type: ignore[import-not-found]

        mount_point = "/content/drive"
        drive.mount(mount_point)
        return "colab", os.path.join(mount_point, colab_subdir)
    except ImportError:
        return "local_fallback", str(Path(local_fallback))


def main() -> None:
    env_mode, data_dir = resolve_cloud_data_dir()
    files = sorted(os.listdir(data_dir))
    print("=== P09: Google Drive Mount & Directory Check ===")
    print(f"Environment mode: {env_mode}")
    print(f"Resolved dataset path: {data_dir}")
    print(f"Available files: {files}")


if __name__ == "__main__":
    main()
