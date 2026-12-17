"""Academic integrity & syllabus compliance verification tests (Batches A, B, C — Units 1–4)."""

from __future__ import annotations

import hashlib
import json
from pathlib import Path


ROOT = Path(__file__).resolve().parent.parent
EXPECTED_SYLLABUS_PDF_SHA256 = (
    "BE542E92F8902212F4B647D01203213E1C8AE271D80E13281AC44C2B15336F21"
)


def test_official_syllabus_pdf_hash_unchanged() -> None:
    pdf = ROOT / "1_Syllabus" / "603 Big Data and Cloud-Based Machine Learning.pdf"
    if not pdf.exists():
        # Strategy A sanitized public exports intentionally exclude the VNSGU PDF (Decision E).
        assert (ROOT / "1_Syllabus" / "syllabus.json").exists()
        return
    digest = hashlib.sha256(pdf.read_bytes()).hexdigest().upper()
    assert digest == EXPECTED_SYLLABUS_PDF_SHA256


def test_official_syllabus_structure() -> None:
    syllabus = json.loads((ROOT / "1_Syllabus" / "syllabus.json").read_text(encoding="utf-8"))
    assert len(syllabus["units"]) == 4
    topic_groups = [tg for u in syllabus["units"] for tg in u["topicGroups"]]
    assert len(topic_groups) == 16
    subtopics = [st for tg in topic_groups for st in tg["subtopics"]]
    assert len(subtopics) == 48
    assert len(syllabus["courseOutcomes"]) == 5
    assert len(syllabus["referenceBooks"]) == 10

    expected_functions = {
        1: ["drive.mount()", "os.listdir()", "open()", "pandas.read_csv()", "pandas.read_json()"],
        2: ["pickle.dump()", "pickle.load()", "joblib.dump()", "joblib.load()", "predict()", "predict_proba()"],
        3: ["read_csv()", "to_csv()", "apply()", "StandardScaler().transform()", "predict()"],
        4: ["Flask()", "route()", "request", "jsonify()", "requests.get()", "requests.post()", "app.run()"],
    }
    for u in syllabus["units"]:
        assert u["requiredFunctions"] == expected_functions[u["unitNumber"]]


def test_all_16_lessons_cover_48_subtopics_and_functions() -> None:
    unit_checks = [
        (1, "1.*.md", [f"1.{g}.{s}" for g in range(1, 5) for s in range(1, 4)], ["drive.mount(", "os.listdir(", "open(", "read_csv(", "read_json("]),
        (2, "2.*.md", [f"2.{g}.{s}" for g in range(1, 5) for s in range(1, 4)], ["pickle.dump(", "pickle.load(", "joblib.dump(", "joblib.load(", "predict(", "predict_proba("]),
        (3, "3.*.md", [f"3.{g}.{s}" for g in range(1, 5) for s in range(1, 4)], ["read_csv(", "to_csv(", "apply(", "StandardScaler", ".transform(", "predict("]),
        (4, "4.*.md", [f"4.{g}.{s}" for g in range(1, 5) for s in range(1, 4)], ["Flask(", ".route(", "request", "jsonify(", "requests.get(", "requests.post(", "app.run("]),
    ]

    for unit_num, glob_pat, subtopics, functions in unit_checks:
        files = sorted((ROOT / "2_Lecture_Notes" / f"Unit-{unit_num}").glob(glob_pat))
        assert len(files) == 4, f"Expected 4 lessons in Unit-{unit_num}"
        combined = "\n".join(p.read_text(encoding="utf-8") for p in files)
        for sub in subtopics:
            assert sub in combined, f"Missing Unit {unit_num} subtopic {sub}"
        for fn in functions:
            assert fn in combined, f"Missing Unit {unit_num} function {fn}"


def test_all_four_mcq_banks_and_unique_ids() -> None:
    all_questions: list[dict] = []
    for unit_num in (1, 2, 3, 4):
        bank = json.loads((ROOT / "5_QuestionBank" / f"unit-{unit_num}-mcqs.json").read_text(encoding="utf-8"))
        assert bank["facultyApproved"] is True
        assert bank["status"] == "faculty_approved"
        assert len(bank["questions"]) >= 40
        for q in bank["questions"]:
            assert q["unit"] == unit_num
            assert q["subtopicId"].startswith(f"{unit_num}.")
            assert len(q["options"]) == 4
            assert q["correctIndex"] in (0, 1, 2, 3)
            assert len(q["explanation"].strip()) > 10
        all_questions.extend(bank["questions"])

    assert len(all_questions) >= 162
    ids = {q["id"] for q in all_questions}
    assert len(ids) == len(all_questions)


def test_no_fabricated_previous_year_papers() -> None:
    papers_dir = ROOT / "7_Previous_Year_Papers"
    files = [p.name for p in papers_dir.iterdir()]
    assert files == ["README.md"]
