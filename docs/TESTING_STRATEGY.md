# Testing & Verification Strategy (`docs/TESTING_STRATEGY.md`)

## 1. Automated Quality Layers

| Layer | Tooling | Scope Verified |
| :--- | :--- | :--- |
| **Academic & Syllabus Checks** | `pytest` + `website/tests/content.test.ts` | 4 units, 16 topic groups, 48 official subtopics, 5 COs, 10 reference books, Unit 1–4 function coverage, 162+ MCQs, canonical file presence, approval gate invariants |
| **Python Linting** | `ruff check .` | Static lint checks across `scripts/`, practical programs (`P01`–`P40`), notebook generators, `MP01`–`MP03`, Flagship Capstone, and Python test suites |
| **TypeScript, ESLint & Prettier** | `astro check`, `tsc --noEmit`, `npm run lint`, `npm run format:check` | Strict typing, ESLint rules, and consistent formatting across Astro pages, React labs (`L01`–`L12`)/dashboards, content loaders, and test suites |
| **Unit & Parity Tests** | `vitest` (`content.test.ts`, `progress.test.ts`, `irisInference.test.ts`, `publication-safeguards.test.ts`, `quiz.test.ts`) | Progress schema v2 persistence & v1 migration, Missions `M1`–`M12` / 19 Passport badges, corrupted LocalStorage recovery, deterministic option-ID quiz shuffling, 7-gate & SHA-256 register negative/positive leakage tests, and browser Iris inference parity across 131 vectors |
| **Build & Eligibility Gates** | `website/scripts/build.mjs` + `eligibility.mjs` + `check-dist.mjs` | Review build vs. 7-gate production eligibility failure (70 manifest entries / 132 review register records, SHA-256 register tamper protection, stale `dist/` cleanup), Pagefind index generation, base-path links, secret/mock-key/restricted-file scan |
| **Browser & Accessibility** | `playwright` (Chromium, Firefox, WebKit) + `@axe-core/playwright` | Desktop & mobile layouts, light/dark themes, keyboard navigation, labs `L01`–`L12` playback/reset/challenges, Unit 1–4 quizzes, Exam Preparation Centre, Getting Started, Faculty Review Centre, My Learning & Printable Report, 7 ZIP + 6 eBook downloads, Pagefind search, zero critical console/axe errors |
| **Python, Notebooks & Projects** | `pytest` across all verification suites (`pip-audit 2.10.1` clean) | Execution of Practicals `P01`–`P40`, separate-process Pickle/Joblib/chunked/API round-trips, isolated outside-repo ZIP execution (`U2`/`U3`/`U4`/`MP01`/`MP02`/`MP03`/Capstone), local execution of Notebooks `NB01`–`NB16` via `nbclient`, live HTTP Flask & 11-interface parity |

## 2. Exact Verification Commands

### Python Suite (from project root)
```powershell
.\.venv\Scripts\ruff.exe check .
.\.venv\Scripts\pytest.exe tests\ -v
```

### Website Suite (from `website/`)
```powershell
npm run format:check
npm run lint
npm run check
npm test
npm run build:review
npm run check:dist
npm run test:e2e
```

### Production Eligibility Check (expected to fail cleanly until faculty approval is granted)
```powershell
npm run build:prod
```
