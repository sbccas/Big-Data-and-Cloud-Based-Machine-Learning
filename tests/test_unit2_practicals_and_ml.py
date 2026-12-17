"""Tests for shared ML foundation (cloudml_ml.py) and Unit 2 practicals (P11-P20)."""

from __future__ import annotations

import importlib.util
import json
import subprocess
import sys
from pathlib import Path

import numpy as np
import pandas as pd
import pytest

from scripts.cloudml_ml import (
    FEATURE_COLUMNS,
    load_trusted_model_joblib,
    load_trusted_model_pickle,
    predict_with_probabilities,
    save_model_joblib,
    save_model_pickle,
    train_iris_pipeline,
    validate_feature_frame,
)

ROOT = Path(__file__).resolve().parent.parent
PRACTICAL_DIR = ROOT / "3_Projects_Presentations" / "Practical_Programs" / "Unit-2"


def load_module(filename: str):
    path = PRACTICAL_DIR / filename
    spec = importlib.util.spec_from_file_location(path.stem, path)
    assert spec and spec.loader
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def test_unit2_manifest_lists_10_practicals() -> None:
    manifest = json.loads((PRACTICAL_DIR / "manifest.json").read_text(encoding="utf-8"))
    assert len(manifest["practicals"]) == 10
    for item in manifest["practicals"]:
        assert (ROOT / item["filePath"]).exists()


def test_shared_ml_round_trip_and_validation(tmp_path: Path) -> None:
    trained = train_iris_pipeline(random_state=42, test_size=0.2)
    pipe = trained["pipeline"]
    assert trained["metadata"]["testAccuracy"] == pytest.approx(0.9333, abs=1e-4)

    pkl_path = save_model_pickle(pipe, tmp_path / "model.pkl")
    jbl_path = save_model_joblib(pipe, tmp_path / "model.joblib", compress=3)
    restored_pkl = load_trusted_model_pickle(pkl_path)
    restored_jbl = load_trusted_model_joblib(jbl_path)

    samples = pd.read_csv(ROOT / "datasets" / "iris_new_samples.csv")[FEATURE_COLUMNS]
    orig_probs = pipe.predict_proba(samples)
    assert np.max(np.abs(orig_probs - restored_pkl.predict_proba(samples))) == pytest.approx(0.0, abs=1e-12)
    assert np.max(np.abs(orig_probs - restored_jbl.predict_proba(samples))) == pytest.approx(0.0, abs=1e-12)

    preds = predict_with_probabilities(restored_jbl, samples)
    assert len(preds) == 11
    for p in preds:
        prob_sum = sum(p["probabilities"].values())
        assert prob_sum == pytest.approx(1.0, abs=1e-6)

    # Swapped column order should be re-indexed cleanly
    swapped = samples[list(reversed(FEATURE_COLUMNS))]
    reordered = validate_feature_frame(swapped)
    assert list(reordered.columns) == FEATURE_COLUMNS

    # Missing column, NaN, and non-positive values must raise ValueError
    with pytest.raises(ValueError):
        validate_feature_frame(samples.drop(columns=["petal_width_cm"]))
    bad_nan = samples.copy()
    bad_nan.iloc[0, 0] = np.nan
    with pytest.raises(ValueError):
        validate_feature_frame(bad_nan)
    bad_neg = samples.copy()
    bad_neg.iloc[0, 0] = -1.2
    with pytest.raises(ValueError):
        validate_feature_frame(bad_neg)


def test_exported_fixture_and_extended_parity_reproducibility() -> None:
    """Ensure iris_model_fixture.json & 120-case extended parity suite match fresh Python training."""
    fixture = json.loads((ROOT / "datasets" / "iris_model_fixture.json").read_text(encoding="utf-8"))
    ext = json.loads(
        (ROOT / "website" / "tests" / "fixtures" / "iris_extended_parity.json").read_text(
            encoding="utf-8"
        )
    )
    assert ext["caseCount"] >= 100
    assert len(ext["cases"]) == ext["caseCount"]

    trained = train_iris_pipeline(random_state=42, test_size=0.2)
    pipe = trained["pipeline"]
    scaler = pipe.named_steps["scaler"]
    clf = pipe.named_steps["classifier"]

    assert np.max(np.abs(np.array(fixture["preprocessing"]["mean"]) - scaler.mean_)) <= 1e-12
    assert np.max(np.abs(np.array(fixture["preprocessing"]["scale"]) - scaler.scale_)) <= 1e-12
    assert np.max(np.abs(np.array(fixture["classifier"]["coef"]) - clf.coef_)) <= 1e-12
    assert np.max(np.abs(np.array(fixture["classifier"]["intercept"]) - clf.intercept_)) <= 1e-12

    all_cases = fixture["referenceCases"] + ext["cases"]
    df = pd.DataFrame([c["input"] for c in all_cases], columns=FEATURE_COLUMNS)
    probs = pipe.predict_proba(df)
    preds = pipe.predict(df)
    for idx, case in enumerate(all_cases):
        assert str(preds[idx]) == case["expectedClass"]
        assert np.max(np.abs(probs[idx] - np.array(case["expectedProbabilities"]))) <= 1e-12


@pytest.mark.parametrize(
    "script_name",
    [
        "p11_train_classification_model.py",
        "p12_training_vs_inference.py",
        "p13_save_model_pickle.py",
        "p14_load_model_pickle.py",
        "p15_save_model_joblib.py",
        "p16_load_model_joblib.py",
        "p17_compare_pickle_joblib.py",
        "p18_predict_new_data.py",
        "p19_prediction_probabilities.py",
        "p20_reusable_model_pipeline.py",
    ],
)
def test_unit2_practical_scripts_run_cleanly(script_name: str) -> None:
    res = subprocess.run(
        [sys.executable, str(PRACTICAL_DIR / script_name)],
        cwd=str(ROOT),
        capture_output=True,
        text=True,
        check=False,
    )
    assert res.returncode == 0, f"{script_name} failed:\n{res.stderr}"
    assert len(res.stdout.strip()) > 0


def test_unit2_practical_invariants(tmp_path: Path) -> None:
    p11 = load_module("p11_train_classification_model.py")
    r11 = p11.train_and_evaluate()
    assert r11["train_rows"] == 120
    assert r11["test_rows"] == 30
    assert r11["accuracy"] == pytest.approx(0.9333, abs=1e-4)

    p12 = load_module("p12_training_vs_inference.py")
    r12 = p12.demonstrate_training_vs_inference()
    assert r12["not_fitted_caught"] is True
    assert r12["predicted_label"] == "setosa"

    p13 = load_module("p13_save_model_pickle.py")
    r13 = p13.save_iris_pickle_artifact(tmp_path / "p13")
    p14 = load_module("p14_load_model_pickle.py")
    preds14 = p14.load_trusted_and_predict_pickle(r13["pkl_path"])
    assert preds14 == ["setosa", "versicolor", "virginica"]

    p15 = load_module("p15_save_model_joblib.py")
    r15 = p15.save_iris_joblib_variants(tmp_path / "p15")
    p16 = load_module("p16_load_model_joblib.py")
    preds16 = p16.load_trusted_and_predict_joblib(r15["compressed_path"])
    assert preds16 == ["setosa", "versicolor", "virginica"]

    p19 = load_module("p19_prediction_probabilities.py")
    r19 = p19.inspect_probabilities(ROOT / "datasets" / "iris_new_samples.csv")
    assert r19["classes"] == ["setosa", "versicolor", "virginica"]
    assert r19["linear_svc_has_predict_proba"] is False

    p20 = load_module("p20_reusable_model_pipeline.py")
    r20 = p20.run_separate_process_round_trip(ROOT / "datasets" / "iris_new_samples.csv")
    assert r20["labels_match"] is True
    assert r20["max_prob_diff"] == pytest.approx(0.0, abs=1e-12)
