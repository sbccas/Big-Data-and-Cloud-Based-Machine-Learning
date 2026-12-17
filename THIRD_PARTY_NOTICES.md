# Third-Party Notices, Dataset Provenance & Institutional Boundaries (`THIRD_PARTY_NOTICES.md`)

**Project:** Big Data & Cloud ML Learning Lab (`CloudML Lab`)  
**Subject:** `603` — Big Data and Cloud-Based Machine Learning (T.Y. B.Sc. Data Science and Analytics, Semester VI, AY `2026–2027`)  
**Institutional Attribution:** Sutex Bank College of Computer Applications & Science (`SBCCAS`), Amroli SFI Colleges, Surat (`Project Owner: Asst. Prof. Hitesh P. Patel`)

---

## 1. Authoritative Curriculum Attribution & Syllabus PDF Exclusion

- Curriculum structure, unit titles, topic groups (`1.1`–`4.4`), subtopics (`1.1.1`–`4.4.3`), course outcomes (`CO1`–`CO5`), and reference book lists reflect the official syllabus prescribed by **Veer Narmad South Gujarat University (`VNSGU`), Surat**.
- **Exclusion Notice:** The official university PDF (`1_Syllabus/603 Big Data and Cloud-Based Machine Learning.pdf`) is copyright VNSGU and is **excluded from public GitHub exports, website static downloads, ZIP packages, and Student eBooks** because separate university PDF redistribution permission has not been obtained.
- **No Unofficial Institutional Endorsement Beyond Approved Scope:** CloudML Learning Lab supplementary notebooks, MCQs, mock examinations, practical programs, mini projects, interactive browser labs, and grading rubrics are project-authored educational materials for Subject 603 and are not official VNSGU examination papers.

---

## 2. Dataset Provenance & Licenses (`datasets/`)

| Dataset File(s) | Origin & Provenance | Applicable License |
|---|---|---|
| `iris_new_samples.csv`, `iris_model_fixture.json`, `iris_batch_valid.csv`, `iris_batch_with_errors.csv`, `iris_cloud_batch_1000.csv`, `iris_batch_expected_predictions.csv`, `iris_api_sample_request.json`, `iris_api_batch_request.json`, `iris_api_expected_responses.json` | Derived deterministically from `sklearn.datasets.load_iris()` (`scikit-learn`; original Iris dataset by R. A. Fisher, 1936) | **BSD-3-Clause** (scikit-learn) |
| `cloud_storage_inventory.csv`, `cloud_ml_jobs.json`, `student_cloud_notes.txt`, `sensor_telemetry_large_sample.csv` | Synthetic educational fixtures generated locally by project Python scripts (`seed=42`; zero PII) | `CC BY-NC-SA 4.0` (`LICENSE-CONTENT.md`) |

---

## 3. Open-Source Python Dependencies (`requirements.txt`)

- `numpy`, `pandas`, `scikit-learn`, `joblib`, `Flask`, `nbformat`, `nbclient`, `ipykernel`, `pypdf` — **BSD-3-Clause**
- `requests`, `pip-audit` — **Apache-2.0**
- `pytest`, `ruff` — **MIT**

All listed packages are installed independently by users/CI via `pip` according to their upstream licenses and are not vendored in source form.

---

## 4. Open-Source Web Platform & Dev Dependencies (`website/package.json`)

- **Runtime / Shipped Frontend Dependencies:** `astro` (**MIT**), `@astrojs/react` (**MIT**), `react` & `react-dom` (**MIT**), `@tailwindcss/vite` & `tailwindcss` (**MIT**), `mermaid` (**MIT**), `pagefind` (**MIT**), `lucide-react` (**ISC**).
- **Development / Verification Tooling (`devDependencies`, never bundled into static `website/dist/`):** `typescript` (**Apache-2.0**), `@playwright/test` (**Apache-2.0**), `vitest` (**MIT**), `eslint` / `eslint-plugin-astro` / `typescript-eslint` / `@eslint/js` (**MIT**), `prettier` / `prettier-plugin-astro` (**MIT**), `gray-matter` (**MIT**), `@astrojs/check` (**MIT**), `tsx` (**MIT**), `@axe-core/playwright` (**MPL-2.0**, automated QA dev tool only — not distributed in static site assets).

---

## 5. Typography & Reference Citations

- Typography uses browser and operating-system UI/monospace stacks (`system-ui`, `Segoe UI`, `ui-sans-serif`, `Consolas`, `ui-monospace`); zero commercial font binaries are redistributed.
- Textbook references are cited strictly by title, author, publisher, and ISBN (`1_Syllabus/syllabus.json`); zero copyrighted book passages or figures are copied.
