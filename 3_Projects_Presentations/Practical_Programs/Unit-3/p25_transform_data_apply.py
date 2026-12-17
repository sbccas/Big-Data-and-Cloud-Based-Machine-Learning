"""P25: Transforming Data Using Pandas apply() vs. Vectorized Alternatives.

Recommended Unit 3 practical aligned with subtopics 3.2.1 & 3.4.1.
Note: apply() improves readability for complex row rules, while vectorized operations are normally much faster.
"""

from __future__ import annotations

import time
import numpy as np
import pandas as pd


def compare_apply_vs_vectorized(n_rows: int = 5000) -> dict[str, object]:
    rng = np.random.default_rng(42)
    df = pd.DataFrame(
        {
            "sepal_length_cm": rng.uniform(4.3, 7.9, size=n_rows),
            "sepal_width_cm": rng.uniform(2.0, 4.4, size=n_rows),
            "petal_length_cm": rng.uniform(1.0, 6.9, size=n_rows),
            "petal_width_cm": rng.uniform(0.1, 2.5, size=n_rows),
        }
    )

    t0 = time.perf_counter()
    s_apply = df.apply(lambda r: "narrow_petal" if r["petal_length_cm"] < 2.5 else "wide_petal", axis=1)
    t_apply = time.perf_counter() - t0

    t1 = time.perf_counter()
    s_vec = pd.Series(np.where(df["petal_length_cm"] < 2.5, "narrow_petal", "wide_petal"), index=df.index)
    t_vec = time.perf_counter() - t1

    series_len_sq = df["petal_length_cm"].apply(lambda v: round(float(v * v), 4))
    assert (s_apply == s_vec).all()

    return {
        "rows": n_rows,
        "outputs_identical": True,
        "apply_ms": round(t_apply * 1000, 3),
        "vectorized_ms": round(t_vec * 1000, 3),
        "sample_series_apply_head": series_len_sq.head(3).tolist(),
    }


def main() -> None:
    res = compare_apply_vs_vectorized()
    print("=== P25: Pandas apply() vs. Vectorized Operations ===")
    print(res)


if __name__ == "__main__":
    main()
