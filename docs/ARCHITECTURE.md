# System Architecture (`docs/ARCHITECTURE.md`)

## 1. Architectural Goals

CloudML Learning Lab serves two equally important audiences from a **single canonical source of truth**:
1. **GitHub Repository Readers:** Students and faculty browsing `1_Syllabus/`, `2_Lecture_Notes/`, `3_Projects_Presentations/`, `4_Assignments/`, `5_QuestionBank/`, `6_eBooks_ExtraResources/`, `datasets/`, and `notebooks/` directly on GitHub or locally.
2. **Interactive Website Users:** Students using the static GitHub Pages site (`https://sbccas.github.io/Big-Data-and-Cloud-Based-Machine-Learning/`) with interactive laboratories, step-by-step playback, quizzes, search, and browser-local progress tracking.

---

## 2. Single Source of Truth Data Flow

```text
1_Syllabus/syllabus.json ─────────────────────┐
2_Lecture_Notes/Unit-*/lesson-*.md ───────────┼──▶ website/src/content.config.ts
3_Projects_Presentations/Practical_Programs/ ─┤    & website/src/lib/contentLoader.ts
4_Assignments/ & 5_QuestionBank/ ─────────────┤         │
notebooks/ & datasets/ ───────────────────────┘         ▼
                                              Astro Static Site Generator
                                               ├── Static Lesson / Unit / Practical / Quiz HTML
                                               ├── Shiki Code Highlighting + Mermaid SVG/Diagrams
                                               ├── React Islands (Labs L01-L12, Quiz, My Learning)
                                               └── Pagefind Static Search Index (post-build)
```

- Canonical lessons live **only** in `2_Lecture_Notes/Unit-N/*.md` with structured YAML frontmatter (`id`, `unit`, `topicGroup`, `subtopics`, `status`, `facultyApproved`, `objectives`, `prerequisites`, `functionsCovered`).
- Assessments (`5_QuestionBank/unit-1-mcqs.json` + Markdown equivalents) and practical manifests link directly to canonical repository paths so nothing diverges.

---

## 3. Website Technology Stack

| Layer | Choice | Rationale |
| :--- | :--- | :--- |
| Static Framework | Astro 7.5 (`output: 'static'`) | Zero-JS by default for content-heavy academic pages; native Content Collections & Markdown/Shiki |
| Interactive Islands | React 19 + TypeScript (strict) | Rich state management for interactive Labs (`StepPlayer`), `QuizEngine`, and `MyLearningDashboard` |
| Styling | Tailwind CSS v4 + CSS design tokens | Responsive light/dark academic theme, accessible contrast, clean print/reading layout (`@custom-variant dark`) |
| Diagrams | Mermaid (`mermaid` v12) + Accessible SVG | Architecture diagrams in lessons, interactive labs, and reproducible Student eBook PDFs |
| Search | Pagefind (`pagefind`) + lightweight JSON fallback | Zero-backend static full-text search across lessons, practicals, glossary, exams, and syllabus |
| Persistence | Browser `LocalStorage` (`cloudml_lab_progress_v2` migrating `v1`) | Schema-versioned, fault-tolerant local self-study progress, shuffled quiz history, Missions `M1`–`M12`, and 19 Passport badges; zero PII |
| Testing | Vitest 5 + Playwright (Chromium/Firefox/WebKit) + `@axe-core/playwright` | Unit tests for schemas/progress/lab state/leakage; multi-browser, responsive, dark mode, console & a11y checks |

---

## 4. Base-Path & GitHub Pages Configuration

- Production URL: `https://sbccas.github.io/Big-Data-and-Cloud-Based-Machine-Learning/`
- Astro `base` is set via environment configuration (`SITE_BASE` defaulting to `/Big-Data-and-Cloud-Based-Machine-Learning` when building for GitHub Pages, or `/` when overridden if desired, while verifying base-path prefixing on all internal links via `import.meta.env.BASE_URL` and a dedicated `withBase()` helper).
- **Important Technical Boundary:** GitHub Pages is static HTML/CSS/JS only. It never executes Python or Flask server-side. Browser labs (`L01`–`L12`) are deterministic educational simulations (with `L06`/`L08`/`L09`/`L11`/`L12` reusing verified client-side mathematical Iris inference) explicitly labeled as simulations; real Python/Flask/Colab execution runs via standalone `.py` projects, `.ipynb` notebooks, or Google Colab.

---

## 5. Three-Mode Build & Release Gate Architecture

| Operation / Mode | Command | Env Var | Behavior & Gate Enforcement |
| :--- | :--- | :--- | :--- |
| **1. Local Review Build** | `npm run build:review` / `npm run dev:review` | `BUILD_MODE=review` | Includes local academic review materials, `/faculty/` Faculty Review Centre, and restricted review guides with prominent review banners. Passes while release gates remain locked; never valid for external deployment. |
| **2. Candidate Validation Build** | `npm run validate:candidate` | `BUILD_MODE=candidate` | Builds public-format output into `dist-candidate/` **only when** all canonical approvals + 64-hex `approvedContentSha256` hashes + `Gates 1–5` (Technical, Security, Repo Hygiene, Academic, Backup) are cleared. Completely omits `/faculty/` routes/JS and restricted resources; renders a non-authorized candidate banner and **never requires or unlocks `Gate 6` or `Gate 7`**. |
| **3. Authorized Production Build** | `npm run build:prod` | `BUILD_MODE=production` | Requires **all 7 Release Gates (`Gates 1–7`)** cleared (`cleared: true`), including independent written authorizations for GitHub publication (`Gate 6`) and website deployment (`Gate 7`), omits `/faculty/` & all staging/review banners, and verifies zero restricted leaks via `check:dist`. |

> **Repository Visibility vs. Website Build Gate Distinction:** Website `candidate` and `production` gates protect generated static artifacts (`dist-candidate/` / `dist/`) and omit `/faculty/` HTML/JS completely. External source publication requires Strategy A allowlist export with fresh Git history (`docs/security/REPOSITORY_PUBLICATION_AUDIT.md`).
