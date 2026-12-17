"""P17: Comparing Pickle and Joblib Size and Local Save/Load Timings.

Recommended Unit 2 practical aligned with subtopics 2.2.2, 2.2.3, 2.4.1, 2.4.2.
Note: Measurements depend on object structure, compression, CPU, and library versions.
"""

from __future__ import annotations

import pickle
import platform
import tempfile
import time
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.datasets import load_iris
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler


def measure_serialization_comparison() -> dict[str, dict[str, float | int]]:
    """Measure local artifact byte sizes and round-trip timings for two payload types."""
    iris = load_iris(as_frame=False)
    X = pd.DataFrame(iris.data, columns=["sl", "sw", "pl", "pw"])
    pipe = Pipeline([("scaler", StandardScaler()), ("clf", LogisticRegression(max_iter=500, random_state=42))])
    pipe.fit(X, iris.target)

    numpy_heavy = {"weights": np.random.default_rng(42).normal(size=(500, 200))}

    results: dict[str, dict[str, float | int]] = {}
    with tempfile.TemporaryDirectory(prefix="cloudml_p17_") as tmp:
        d = Path(tmp)
        for label, obj in [("iris_pipeline", pipe), ("numpy_500x200", numpy_heavy)]:
            p_pkl = d / f"{label}.pkl"
            p_jbl = d / f"{label}_raw.joblib"
            p_jbl_gz = d / f"{label}_gz3.joblib"

            t0 = time.perf_counter()
            with open(p_pkl, "wb") as fh:
                pickle.dump(obj, fh, protocol=pickle.HIGHEST_PROTOCOL)
            with open(p_pkl, "rb") as fh:
                pickle.load(fh)  # noqa: S301 — trusted temp object
            t_pkl = round((time.perf_counter() - t0) * 1000, 2)

            t1 = time.perf_counter()
            joblib.dump(obj, p_jbl, compress=0)
            joblib.load(p_jbl)
            t_jbl = round((time.perf_counter() - t1) * 1000, 2)

            t2 = time.perf_counter()
            joblib.dump(obj, p_jbl_gz, compress=3)
            joblib.load(p_jbl_gz)
            t_jbl_gz = round((time.perf_counter() - t2) * 1000, 2)

            results[label] = {
                "pickle_bytes": p_pkl.stat().st_size,
                "pickle_ms": t_pkl,
                "joblib_raw_bytes": p_jbl.stat().st_size,
                "joblib_raw_ms": t_jbl,
                "joblib_gz3_bytes": p_jbl_gz.stat().st_size,
                "joblib_gz3_ms": t_jbl_gz,
            }
    return results


def main() -> None:
    stats = measure_serialization_comparison()
    print("=== P17: Pickle vs. Joblib Local Comparison ===")
    print(f"Environment: Python {platform.python_version()} | joblib {joblib.__version__}")
    for name, m in stats.items():
        print(f"Payload '{name}': {m}")
    print("Note: Results are environment- and payload-dependent; neither tool is universally faster or smaller.")


if __name__ == "__main__":
    main()
