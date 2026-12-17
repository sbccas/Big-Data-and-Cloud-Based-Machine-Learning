"""Chunked batch prediction CLI using a trusted restored Joblib model for Mini Project 2."""

from __future__ import annotations

import argparse
import math
import os
import tempfile
from pathlib import Path
import joblib
import numpy as np
import pandas as pd

FEATURE_COLUMNS = ["sepal_length_cm", "sepal_width_cm", "petal_length_cm", "petal_width_cm"]


def validate_chunk(
    chunk: pd.DataFrame,
    drop_invalid: bool = False,
    chunk_idx: int = 1,
) -> tuple[pd.DataFrame, list[dict[str, object]]]:
    missing = [c for c in FEATURE_COLUMNS if c not in chunk.columns]
    if missing:
        raise ValueError(f"Missing required column(s): {missing}")

    valid_idx: list[int] = []
    parsed: dict[str, list[float]] = {c: [] for c in FEATURE_COLUMNS}
    rejected: list[dict[str, object]] = []

    for idx, row in chunk.iterrows():
        errs: list[str] = []
        vals: dict[str, float] = {}
        for col in FEATURE_COLUMNS:
            raw = row[col]
            if isinstance(raw, bool) or str(raw).strip().lower() in {"true", "false"}:
                errs.append(f"{col}:boolean_rejected")
                continue
            try:
                num = float(raw)
            except (TypeError, ValueError):
                errs.append(f"{col}:non_numeric({raw!r})")
                continue
            if not math.isfinite(num):
                errs.append(f"{col}:non_finite({raw!r})")
            elif num <= 0.0 or num > 15.0:
                errs.append(f"{col}:out_of_range({num})")
            else:
                vals[col] = num

        if errs:
            if not drop_invalid:
                raise ValueError(f"Invalid measurement(s) in row index {idx}: {', '.join(errs)}")
            rejected.append(
                {
                    "chunk_index": chunk_idx,
                    "row_index": int(idx),
                    "record_id": str(row.get("record_id", f"row-{idx}")),
                    "reasons": "; ".join(errs),
                }
            )
        else:
            valid_idx.append(int(idx))
            for col in FEATURE_COLUMNS:
                parsed[col].append(vals[col])

    clean = chunk.loc[valid_idx].copy()
    for col in FEATURE_COLUMNS:
        clean[col] = parsed[col]
    return clean, rejected


def run_batch_predict(
    model_path: str | Path,
    input_csv: str | Path,
    output_csv: str | Path,
    chunksize: int = 10,
    overwrite: bool = False,
    drop_invalid: bool = False,
    reject_log: str | Path | None = None,
) -> dict[str, object]:
    if chunksize <= 0:
        raise ValueError("chunksize must be positive.")
    in_path = Path(input_csv)
    out_path = Path(output_csv)
    mod_path = Path(model_path)
    if not mod_path.exists():
        raise FileNotFoundError(f"Trusted model not found: {mod_path}")
    if not in_path.exists():
        raise FileNotFoundError(f"Input CSV not found: {in_path}")
    if out_path.exists() and not overwrite:
        raise FileExistsError(f"Output already exists (pass --overwrite): {out_path}")

    # WARNING: Load only trusted locally generated artifacts
    model = joblib.load(mod_path)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp_name = tempfile.mkstemp(prefix=".mp02_", suffix=".csv", dir=out_path.parent)
    os.close(fd)
    tmp_path = Path(tmp_name)

    total_scored = 0
    all_rejected: list[dict[str, object]] = []
    chunks = 0
    header_written = False

    try:
        try:
            reader = pd.read_csv(in_path, chunksize=chunksize)
            for chunk in reader:
                chunks += 1
                clean, rej = validate_chunk(chunk, drop_invalid=drop_invalid, chunk_idx=chunks)
                all_rejected.extend(rej)
                if clean.empty:
                    continue
                preds = model.predict(clean[FEATURE_COLUMNS])
                probs = model.predict_proba(clean[FEATURE_COLUMNS])
                clean["predicted_species"] = [str(p) for p in preds]
                for col_idx, cls_name in enumerate(model.classes_):
                    clean[f"prob_{cls_name}"] = np.round(probs[:, col_idx], 6)
                clean["confidence"] = np.round(np.max(probs, axis=1), 6)

                clean.to_csv(tmp_path, mode="a" if header_written else "w", header=not header_written, index=False)
                header_written = True
                total_scored += len(clean)
        except pd.errors.EmptyDataError as exc:
            raise ValueError(f"Empty or unreadable CSV: {in_path}") from exc

        if total_scored == 0 and len(all_rejected) == 0:
            raise ValueError(f"Input CSV contains 0 rows: {in_path}")
        if not header_written:
            pd.DataFrame(columns=[*FEATURE_COLUMNS, "predicted_species"]).to_csv(tmp_path, index=False)

        if reject_log is not None and all_rejected:
            rej_path = Path(reject_log)
            rej_path.parent.mkdir(parents=True, exist_ok=True)
            pd.DataFrame(all_rejected).to_csv(rej_path, index=False)

        os.replace(tmp_path, out_path)
    finally:
        if tmp_path.exists():
            tmp_path.unlink(missing_ok=True)

    return {
        "chunks": chunks,
        "rows_scored": total_scored,
        "rows_skipped": len(all_rejected),
        "rejected_records": all_rejected,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Chunked cloud/local batch prediction CLI.")
    parser.add_argument("--model", required=True, help="Path to trusted iris_pipeline.joblib")
    parser.add_argument("--input", required=True, help="Path to input CSV")
    parser.add_argument("--output", required=True, help="Path to output CSV")
    parser.add_argument("--chunksize", type=int, default=10)
    parser.add_argument("--overwrite", action="store_true")
    parser.add_argument("--drop-invalid", action="store_true")
    parser.add_argument("--reject-log", default=None, help="Optional path to write rejected rows & reasons CSV")
    args = parser.parse_args()

    res = run_batch_predict(
        args.model,
        args.input,
        args.output,
        chunksize=args.chunksize,
        overwrite=args.overwrite,
        drop_invalid=args.drop_invalid,
        reject_log=args.reject_log,
    )
    print(f"[MP02 batch] Chunks={res['chunks']} | Scored={res['rows_scored']} | Skipped={res['rows_skipped']} -> {args.output}")


if __name__ == "__main__":
    main()
