# CloudML Lab — Student eBook Generation Pipeline (`6_eBooks_ExtraResources/Student_eBook/`)

This directory contains the Single-Source-of-Truth manifest, A4 typography stylesheet, and documentation used to generate the Subject 603 PDF study guides dynamically from canonical Markdown lessons (`2_Lecture_Notes/`), syllabus metadata (`1_Syllabus/syllabus.json`), practical/notebook/lab manifests, quick revision sheets (`5_QuestionBank/`), and the Subject 603 glossary (`website/src/data/glossary.ts`).

> **Publication Safeguard:** Generated review PDFs carry the banner **ACADEMIC REVIEW COPY — NOT YET APPROVED FOR PUBLICATION**. Derived eBook artifacts inherit approval strictly from all constituent lessons, practicals, notebooks, labs, and revision resources declared in `ebook.manifest.json`. Zero restricted faculty teaching guides are ever included in eBook pipelines.

## Reproducible Build Command

From inside `website/`:

```powershell
npm run generate:ebook
```

Outputs are generated cleanly to `6_eBooks_ExtraResources/Student_eBook/dist/` (version `1.0.0-rc.1`):
1. `CloudML_Lab_Subject_603_Student_eBook.pdf` — Complete full-course student study guide (Units 1–4, 16 lessons, practical/project index, revision sheets & glossary).
2. `CloudML_Lab_Unit_1_Study_Guide.pdf` .. `CloudML_Lab_Unit_4_Study_Guide.pdf` — Unit-focused study guides built from the same canonical sources.
3. `CloudML_Lab_Practical_and_Lab_Workbook.pdf` — Structured reference workbook across all 40 Practicals, 16 Notebooks, 12 Labs, 3 Mini Projects & Flagship Capstone.
