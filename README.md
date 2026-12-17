<div align="center">

<img src="assets/social_banner.jpg" alt="Subject 603: Big Data and Cloud-Based Machine Learning — By Asst. Prof. Hitesh P. Patel" width="100%" />

### **Big Data & Cloud-Based Machine Learning (Subject 603)**
*T.Y. B.Sc. (Data Science and Analytics) · Semester VI · Veer Narmad South Gujarat University (VNSGU), Surat*

[![Live Website](https://img.shields.io/badge/Live_Learning_Lab-CloudML_Lab-0284c7?style=for-the-badge)](https://sbccas.github.io/Big-Data-and-Cloud-Based-Machine-Learning/)
[![Release](https://img.shields.io/badge/Release-v1.0.0-059669?style=for-the-badge)](https://github.com/sbccas/Big-Data-and-Cloud-Based-Machine-Learning/releases/tag/v1.0.0)
[![Code License: MIT](https://img.shields.io/badge/Code_License-MIT-slate?style=for-the-badge)](./LICENSE)
[![Content License: CC BY-NC-SA 4.0](https://img.shields.io/badge/Content-CC_BY--NC--SA_4.0-4338ca?style=for-the-badge)](./LICENSE-CONTENT.md)

</div>

**CloudML Learning Lab** — Comprehensive academic repository and interactive learning platform for **Subject 603: Big Data and Cloud-Based Machine Learning**, T.Y. B.Sc. (Data Science and Analytics), Semester VI, Veer Narmad South Gujarat University (VNSGU), Surat.

- **Institution:** Sutex Bank College of Computer Applications & Science (SBCCAS), Amroli SFI Colleges, Surat
- **Project Owner:** Asst. Prof. Hitesh P. Patel
- **Academic Year:** 2026–2027 (w.e.f. June 2026–2027)
- **Credits:** 4 Credits | **NCrF Credit Level:** 5.5
- **Theory Code:** `2611001306022001` | **Practical Code:** `2611001306022002`
- **Current Build Status:** **Version `1.0.0` Released (`Gates 1–7` Cleared)** — [Public GitHub Repository](https://github.com/sbccas/Big-Data-and-Cloud-Based-Machine-Learning) · [Live CloudML Lab Website](https://sbccas.github.io/Big-Data-and-Cloud-Based-Machine-Learning/) · [Release `v1.0.0`](https://github.com/sbccas/Big-Data-and-Cloud-Based-Machine-Learning/releases/tag/v1.0.0) *(this master archive remains private offline)*
- **Licensing:** Original code under [MIT License](./LICENSE); original instructional content under [CC BY-NC-SA 4.0](./LICENSE-CONTENT.md); third-party datasets, packages & VNSGU syllabus PDF exclusions in [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).

---

## Learning Journey

```text
Cloud Fundamentals ➔ Cloud Storage ➔ Google Colab ➔ Model Training ➔ Serialization ➔ Batch Prediction ➔ Flask API ➔ End-to-End ML Application
```

Building directly on Semester V (**Subject 505: Big Data Handling and Management for Machine Learning Applications**), Subject 603 transitions students from local data analysis and model training to cloud-hosted datasets, model persistence, batch inference, and RESTful ML APIs.

---

## Repository Structure

```text
603 BDCBML/
├── 1_Syllabus/                  # Official syllabus PDF, SYLLABUS.md, syllabus.json, COURSE_OUTCOMES.md
├── 2_Lecture_Notes/             # Canonical Markdown lessons (Units 1–4 implemented, 16 lessons)
├── 3_Projects_Presentations/    # Practical programs (P01-P40), Mini Projects 1-3, Flagship Capstone
├── 4_Assignments/               # Unit-wise assignments with rubrics (Units 1-4)
├── 5_QuestionBank/              # MCQs, short/long questions, viva & practical exam prep, revision sheets
├── 6_eBooks_ExtraResources/     # Teaching guides, curated references, study guides
├── 7_Previous_Year_Papers/      # Reserved for authentic VNSGU papers (no fabricated papers)
├── datasets/                    # Deterministic sample CSV/JSON datasets with provenance
├── notebooks/                   # Executable Jupyter/Colab notebooks
├── website/                     # Static Astro + React + TypeScript interactive learning platform
├── scripts/                     # Validation, verification, and release eligibility scripts
├── tests/                       # Python & notebook verification suite (pytest)
├── docs/                        # Governance, architecture, roadmap, coverage matrix, reports, screenshots
└── .github/workflows/           # CI verification and gated GitHub Pages deployment workflow
```

---

## Quick Start

### 1. Run Python Practicals & Tests

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
pytest tests/ -v
```

### 2. Run the Interactive Learning Website (Review Mode)

```powershell
cd website
npm ci
npm run dev:review
```

For full build and verification instructions, see [docs/TESTING_STRATEGY.md](./docs/TESTING_STRATEGY.md) and [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md).

---

## Academic Integrity & Publication Safeguards

- All canonical syllabus metadata is preserved verbatim from [1_Syllabus/603 Big Data and Cloud-Based Machine Learning.pdf](./1_Syllabus/603%20Big%20Data%20and%20Cloud-Based%20Machine%20Learning.pdf).
- Unapproved academic content is visible in the **local review build** (`BUILD_MODE=review`) with explicit status badges and excluded from **publication-ready production builds** (`BUILD_MODE=production`) until faculty approval is recorded.
- Browser-based progress and CloudML Developer Passport records are stored **locally in browser `LocalStorage`** as self-study tracking only—never as official university grades.
