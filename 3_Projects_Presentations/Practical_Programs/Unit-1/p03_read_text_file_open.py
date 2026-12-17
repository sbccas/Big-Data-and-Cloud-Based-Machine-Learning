"""P03: Reading Text Files Safely Using open().

Recommended Unit 1 practical aligned with subtopic 1.4.2.
"""

from __future__ import annotations

from pathlib import Path


def read_text_summary(filepath: str | Path = "datasets/student_cloud_notes.txt") -> dict[str, object]:
    """Read a UTF-8 text file using a with-open context manager and compute counts."""
    with open(filepath, "r", encoding="utf-8") as fh:
        lines = [line.rstrip("\r\n") for line in fh]
    word_count = sum(len(line.split()) for line in lines)
    return {
        "line_count": len(lines),
        "word_count": word_count,
        "lines": lines,
    }


def main() -> None:
    summary = read_text_summary()
    print("=== P03: Reading Text File via with open() ===")
    print(f"Lines: {summary['line_count']} | Words: {summary['word_count']}")
    for idx, line in enumerate(summary["lines"], start=1):  # type: ignore[arg-type]
        print(f"  {idx}: {line}")


if __name__ == "__main__":
    main()
