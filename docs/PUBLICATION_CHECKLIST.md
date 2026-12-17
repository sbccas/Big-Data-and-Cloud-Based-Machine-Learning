# Publication Checklist (`docs/PUBLICATION_CHECKLIST.md`)

External GitHub publication and GitHub Pages deployment (`BUILD_MODE=production`) MUST NOT proceed until every gate below is checked and verified:

## 1. Seven Independent Release Gates (`docs/RELEASE_APPROVAL_MANIFEST.json` v2.0.0)
- [x] **Gate 1 — Technical Completion (`gate1_technicalCompletion`):** Batches A, B, C, and D technically reviewed, remediated (`BATCH_D_TECHNICAL_RE_REVIEW.md`), and formally closed (`BATCH_D_FORMAL_CLOSURE.md`, `PROJECT_DEVELOPMENT_FORMAL_CLOSURE.md`). *(Approved 2026-12-15)*
- [x] **Gate 2 — Dependency Security Clearance (`gate2_dependencySecurity`):** Cleared `2026-12-17` after `npm audit --audit-level=high`, `npm audit --omit=dev --audit-level=high`, `npm audit --json`, `pip check`, and `pip-audit --desc` confirmed `0` critical/high CVEs and `0` Python vulnerabilities under Decision B's 9 conditions.
- [x] **Gate 3 — Repository & Git-History Clearance (`gate3_repositoryPublication`):** Cleared `2026-12-17` after Strategy A allowlist export (`C:\AI Projects\603 BDCBML Public Release`, orphan commit `d06d1aa9`), active `MIT` + `CC BY-NC-SA 4.0` licenses, permanent VNSGU PDF exclusion, and zero secret/restricted Git object leaks verified.
- [x] **Gate 4 — Faculty Academic Approval (`gate4_facultyAcademicApproval`):** Cleared `2026-12-17` per owner Decisions A–B (`121` core public-candidate resources + `6` Approved Edition PDFs version-bound with 64-hex `approvedContentSha256`; `NB03`/`NB09` Colab manually verified by owner; `5` restricted faculty files withheld).
- [x] **Gate 5 — Backup and Recovery Verification (`gate5_backupAndRecovery`):** Cleared `2026-12-17` per owner Decision E confirming offline archival & hash verification of bundles and PDFs (plus final post-execution private backup snapshot).
- [ ] **Gate 6 — GitHub Publication Authorization (`gate6_githubPublicationAuth`):** **BLOCKED AT EXECUTION (`cleared: false`).** Conditional owner authorization confirmed (`Decision G`), but external repository creation/push to `sbccas/Big-Data-and-Cloud-Based-Machine-Learning` stopped because GitHub CLI is authenticated as `jyotOS-Core` without `sbccas` permissions.
- [ ] **Gate 7 — Website Deployment Authorization (`gate7_websiteDeploymentAuth`):** **BLOCKED AT EXECUTION (`cleared: false`).** Conditional owner authorization confirmed (`Decision H`), blocked pending Gate 6 clearance and authorized `sbccas` GitHub Pages deployment.

## 2. Technical & Build Verification Commands
- [x] `npm audit --audit-level=high` and `npm audit --omit=dev --audit-level=high` pass cleanly (`0` high/critical CVEs on `2026-12-17`).
- [x] `npm run validate:candidate` (`BUILD_MODE=candidate`) passes version-bound hashes, `Gates 1–5`, `/faculty/` route exclusion, and Pagefind/resource verification on `C:\AI Projects\603 BDCBML Public Release` (`50` routes, `130` resources, `0` errors).
- [ ] `npm run build:prod` + `npm run check:dist` *(blocked locally pending Gate 6 & Gate 7 `sbccas` publication/deployment clearance; candidate equivalent passed `check:dist`)*.
- [x] `pytest tests/ -v` passes `83/83` tests (`100%`) cleanly on the sanitized public export (`exit 0`).
- [x] Secret & notebook output scan confirms `0` API keys, credentials, `.env` values, saved notebook outputs, restricted faculty objects (`353` objects scanned), or forbidden files in sanitized public export.

## 3. Repository & Attribution Hygiene
- [x] `datasets/README.md` and `THIRD_PARTY_NOTICES.md` document provenance and license for every dataset and dependency.
- [x] `7_Previous_Year_Papers/` contains no fabricated papers.
- [x] Zero restricted faculty answer keys (`FACULTY_ONLY_Mock_Exam_Answer_Keys.md`, `Unit-*_Faculty_Teaching_Guide.md`) or `/faculty/` review controls exist anywhere in `C:\AI Projects\603 BDCBML Public Release` or `dist-candidate/`.
- [x] `1_Syllabus/603 Big Data and Cloud-Based Machine Learning.pdf` excluded from sanitized public exports, downloads, ZIPs, and student eBooks (`Decision E`).
