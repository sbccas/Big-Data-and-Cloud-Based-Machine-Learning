import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import matter from "gray-matter";

const HEX64_RE = /^[a-f0-9]{64}$/i;

export function computeSha256(fullPath) {
  return crypto
    .createHash("sha256")
    .update(fs.readFileSync(fullPath))
    .digest("hex");
}

export function computeFilesSha256(repoRoot, relPaths) {
  const hash = crypto.createHash("sha256");
  for (const rel of [...relPaths].sort()) {
    const full = path.join(repoRoot, rel);
    hash.update(rel.replace(/\\/g, "/"));
    if (fs.existsSync(full)) {
      hash.update(fs.readFileSync(full));
    }
  }
  return hash.digest("hex");
}

export function verifyApprovedHash(
  label,
  actualSha256,
  expectedSha256,
  mode,
  issues,
) {
  const isStrict = mode === "production" || mode === "candidate";
  if (typeof expectedSha256 !== "string" || !HEX64_RE.test(expectedSha256)) {
    if (isStrict) {
      issues.push(
        `Integrity check failed: ${label} missing or invalid approvedContentSha256 (revalidation required)`,
      );
      return false;
    }
    return true;
  }
  if (actualSha256 !== expectedSha256.toLowerCase()) {
    issues.push(
      `Integrity check failed: ${label} modified after faculty approval (revalidation required)`,
    );
    return false;
  }
  return true;
}

export function evaluateEligibility(
  mode = process.env.BUILD_MODE ?? "review",
  options = {},
) {
  const isStrict = mode === "production" || mode === "candidate";
  const repoRoot = path.resolve(
    options.repoRoot ??
      process.env.CLOUDML_REPO_ROOT ??
      path.resolve(process.cwd(), ".."),
  );
  const lectureDir = path.join(repoRoot, "2_Lecture_Notes");
  const questionBankDir = path.join(repoRoot, "5_QuestionBank");
  const releaseManifestPath = path.join(
    repoRoot,
    "docs",
    "RELEASE_APPROVAL_MANIFEST.json",
  );
  const issues = [];
  const categories = {
    lessons: { checked: 0, approved: 0 },
    labs: { checked: 0, approved: 0 },
    practicals: { checked: 0, approved: 0 },
    notebooks: { checked: 0, approved: 0 },
    mcqBanks: { checked: 0, approved: 0 },
    assignments: { checked: 0, approved: 0 },
    questionBanks: { checked: 0, approved: 0 },
    mockExams: { checked: 0, approved: 0 },
    revisionResources: { checked: 0, approved: 0 },
    facultyResources: { checked: 0, approved: 0, restrictedExcluded: 0 },
    downloadableDatasets: { checked: 0, approved: 0 },
    miniProjects: { checked: 0, approved: 0 },
    capstone: { checked: 0, approved: 0 },
  };

  if (!fs.existsSync(releaseManifestPath)) {
    issues.push("Missing docs/RELEASE_APPROVAL_MANIFEST.json");
    return { mode, categories, issues };
  }

  const releaseManifest = JSON.parse(
    fs.readFileSync(releaseManifestPath, "utf8"),
  );
  const res = releaseManifest.resources;

  // 1. Canonical Lessons
  const manifestLessonMap = new Map(res.lessons.map((l) => [l.id, l]));
  if (fs.existsSync(lectureDir)) {
    const unitDirs = fs
      .readdirSync(lectureDir, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name);

    for (const unitDir of unitDirs) {
      const fullUnit = path.join(lectureDir, unitDir);
      const mdFiles = fs
        .readdirSync(fullUnit)
        .filter((f) => f.endsWith(".md") && !f.startsWith("README"));

      for (const file of mdFiles) {
        categories.lessons.checked += 1;
        const fullPath = path.join(fullUnit, file);
        const raw = fs.readFileSync(fullPath, "utf8");
        const data = matter(raw).data ?? {};
        const manifestEntry = manifestLessonMap.get(data.id);
        const approved =
          data.facultyApproved === true &&
          data.status === "faculty_approved" &&
          manifestEntry?.facultyApproved === true;

        if (!manifestEntry) {
          issues.push(
            `Lesson ${unitDir}/${file} missing from RELEASE_APPROVAL_MANIFEST.json`,
          );
        }
        if (approved) {
          const actualHash = computeSha256(fullPath);
          if (
            verifyApprovedHash(
              `${unitDir}/${file}`,
              actualHash,
              manifestEntry?.approvedContentSha256,
              mode,
              issues,
            )
          ) {
            categories.lessons.approved += 1;
          }
        } else if (isStrict) {
          issues.push(
            `Lesson ${unitDir}/${file} is not faculty_approved (status=${String(data.status)}, facultyApproved=${String(data.facultyApproved)})`,
          );
        }
      }
    }
  }

  // 2. Interactive Laboratories
  for (const lab of res.labs) {
    if (lab.status === "planned") continue;
    categories.labs.checked += 1;
    const labPath = path.join(repoRoot, lab.path);
    if (!fs.existsSync(labPath)) {
      issues.push(`Interactive Lab ${lab.id} file missing: ${lab.path}`);
      continue;
    }
    if (lab.facultyApproved === true && lab.status === "faculty_approved") {
      if (
        verifyApprovedHash(
          `Interactive Lab ${lab.id} (${lab.path})`,
          computeSha256(labPath),
          lab.approvedContentSha256,
          mode,
          issues,
        )
      ) {
        categories.labs.approved += 1;
      }
    } else if (isStrict) {
      issues.push(`Interactive Lab ${lab.id} is not faculty_approved`);
    }
  }

  // 3. Practical Programs (Unit 1-4 manifests)
  for (const pm of res.practicals.manifests) {
    const pmFull = path.join(repoRoot, pm.manifestPath);
    if (!fs.existsSync(pmFull)) {
      issues.push(`Practical manifest missing: ${pm.manifestPath}`);
      continue;
    }
    const practicalManifest = JSON.parse(fs.readFileSync(pmFull, "utf8"));
    for (const p of practicalManifest.practicals) {
      categories.practicals.checked += 1;
      const pFull = path.join(repoRoot, p.filePath);
      if (!fs.existsSync(pFull)) {
        issues.push(`Practical ${p.id} file missing: ${p.filePath}`);
        continue;
      }
      const approved = pm.parentApproved === true && p.facultyApproved === true;
      if (approved) {
        if (
          verifyApprovedHash(
            `Practical ${p.id} (${p.filePath})`,
            computeSha256(pFull),
            p.approvedContentSha256,
            mode,
            issues,
          )
        ) {
          categories.practicals.approved += 1;
        }
      } else if (isStrict) {
        issues.push(`Practical ${p.id} is not faculty_approved`);
      }
    }
  }

  // 4. Notebooks
  const nbManifestFull = path.join(repoRoot, res.notebooks.manifestPath);
  if (!fs.existsSync(nbManifestFull)) {
    issues.push(`Notebook manifest missing: ${res.notebooks.manifestPath}`);
  } else {
    const nbManifest = JSON.parse(fs.readFileSync(nbManifestFull, "utf8"));
    for (const nb of nbManifest.notebooks) {
      categories.notebooks.checked += 1;
      const nbFull = path.join(repoRoot, nb.filePath);
      if (!fs.existsSync(nbFull)) {
        issues.push(`Notebook ${nb.id} file missing: ${nb.filePath}`);
        continue;
      }
      const approved =
        res.notebooks.parentApproved === true && nb.facultyApproved === true;
      if (approved) {
        if (
          verifyApprovedHash(
            `Notebook ${nb.id} (${nb.filePath})`,
            computeSha256(nbFull),
            nb.approvedContentSha256,
            mode,
            issues,
          )
        ) {
          categories.notebooks.approved += 1;
        }
      } else if (isStrict) {
        issues.push(`Notebook ${nb.id} is not faculty_approved`);
      }
    }
  }

  // 5. MCQ Banks
  if (fs.existsSync(questionBankDir)) {
    const jsonFiles = fs
      .readdirSync(questionBankDir)
      .filter((f) => f.endsWith(".json"));
    const mcqMap = new Map(res.mcqBanks.map((m) => [m.id, m]));
    for (const jf of jsonFiles) {
      categories.mcqBanks.checked += 1;
      const jfFull = path.join(questionBankDir, jf);
      const parsed = JSON.parse(fs.readFileSync(jfFull, "utf8"));
      const entry = mcqMap.get(parsed.id);
      const approved =
        parsed.facultyApproved === true &&
        parsed.status === "faculty_approved" &&
        entry?.facultyApproved === true;
      if (!entry) {
        issues.push(
          `MCQ bank ${jf} missing from RELEASE_APPROVAL_MANIFEST.json`,
        );
      }
      if (approved) {
        if (
          verifyApprovedHash(
            `MCQ Bank ${jf}`,
            computeSha256(jfFull),
            entry?.approvedContentSha256,
            mode,
            issues,
          )
        ) {
          categories.mcqBanks.approved += 1;
        }
      } else if (isStrict) {
        issues.push(
          `MCQ Bank ${jf} is not faculty_approved (status=${String(parsed.status)}, facultyApproved=${String(parsed.facultyApproved)})`,
        );
      }
    }
  }

  // 6. Assignments, Question Banks (MD), Mock Exams, Revision Resources
  const checkSingleArray = (items, catKey, label) => {
    for (const item of items) {
      categories[catKey].checked += 1;
      const fullPath = path.join(repoRoot, item.path);
      if (!fs.existsSync(fullPath)) {
        issues.push(`${label} ${item.id} file missing: ${item.path}`);
        continue;
      }
      if (item.facultyApproved === true && item.status === "faculty_approved") {
        if (
          verifyApprovedHash(
            item.path,
            computeSha256(fullPath),
            item.approvedContentSha256,
            mode,
            issues,
          )
        ) {
          categories[catKey].approved += 1;
        }
      } else if (isStrict) {
        issues.push(`${label} ${item.id} is not faculty_approved`);
      }
    }
  };

  checkSingleArray(res.assignments, "assignments", "Assignment");
  checkSingleArray(res.questionBanks, "questionBanks", "Question Bank");
  checkSingleArray(res.mockExams ?? [], "mockExams", "Mock Exam");
  checkSingleArray(
    res.revisionResources,
    "revisionResources",
    "Revision Resource",
  );

  // Restricted faculty resources stay excluded from public student builds regardless of facultyApproved flag
  for (const fr of res.facultyResources ?? []) {
    categories.facultyResources.checked += 1;
    const fullPath = path.join(repoRoot, fr.path);
    if (!fs.existsSync(fullPath)) {
      issues.push(`Faculty Resource ${fr.id} file missing: ${fr.path}`);
      continue;
    }
    if (fr.restrictedToReview === true) {
      categories.facultyResources.restrictedExcluded += 1;
    } else if (isStrict) {
      issues.push(
        `Faculty Resource ${fr.id} is missing restrictedToReview protection`,
      );
    }
  }

  // 7. Downloadable Datasets (multi-file hash binding)
  const dsMissing = res.downloadableDatasets.files.filter(
    (f) => !fs.existsSync(path.join(repoRoot, f)),
  );
  for (const dsFile of res.downloadableDatasets.files) {
    categories.downloadableDatasets.checked += 1;
    if (!fs.existsSync(path.join(repoRoot, dsFile))) {
      issues.push(`Dataset file missing: ${dsFile}`);
      continue;
    }
    if (res.downloadableDatasets.parentApproved !== true && isStrict) {
      issues.push(`Dataset ${dsFile} is not approved for public release`);
    }
  }
  if (
    dsMissing.length === 0 &&
    res.downloadableDatasets.parentApproved === true
  ) {
    if (
      verifyApprovedHash(
        "downloadableDatasets bundle",
        computeFilesSha256(repoRoot, res.downloadableDatasets.files),
        res.downloadableDatasets.approvedContentSha256,
        mode,
        issues,
      )
    ) {
      categories.downloadableDatasets.approved =
        res.downloadableDatasets.files.length;
    }
  }

  // 8. Mini Projects 1-3 (multi-file hash binding)
  for (const mp of res.miniProjects ?? []) {
    categories.miniProjects.checked += 1;
    const missingFiles = mp.files.filter(
      (f) => !fs.existsSync(path.join(repoRoot, f)),
    );
    if (missingFiles.length > 0) {
      issues.push(
        `Mini Project ${mp.id} missing files: ${missingFiles.join(", ")}`,
      );
      continue;
    }
    if (mp.facultyApproved === true && mp.status === "faculty_approved") {
      if (
        verifyApprovedHash(
          `Mini Project ${mp.id} (${mp.baseDir})`,
          computeFilesSha256(repoRoot, mp.files),
          mp.approvedContentSha256,
          mode,
          issues,
        )
      ) {
        categories.miniProjects.approved += 1;
      }
    } else if (isStrict) {
      issues.push(`Mini Project ${mp.id} is not faculty_approved`);
    }
  }

  // 9. Flagship Capstone (multi-file hash binding)
  const cap = res.capstone;
  if (cap) {
    categories.capstone.checked += 1;
    const missingFiles = cap.files.filter(
      (f) => !fs.existsSync(path.join(repoRoot, f)),
    );
    if (missingFiles.length > 0) {
      issues.push(
        `Capstone ${cap.id} missing files: ${missingFiles.join(", ")}`,
      );
    } else if (
      cap.facultyApproved === true &&
      cap.status === "faculty_approved"
    ) {
      if (
        verifyApprovedHash(
          `Capstone ${cap.id} (${cap.baseDir})`,
          computeFilesSha256(repoRoot, cap.files),
          cap.approvedContentSha256,
          mode,
          issues,
        )
      ) {
        categories.capstone.approved += 1;
      }
    } else if (isStrict) {
      issues.push(`Capstone ${cap.id} is not faculty_approved`);
    }
  }

  // 10. Optional Faculty Review Register consistency check (stale register cannot renew approval)
  const regPath = path.join(repoRoot, "docs", "FACULTY_REVIEW_REGISTER.json");
  if (isStrict && fs.existsSync(regPath)) {
    const reg = JSON.parse(fs.readFileSync(regPath, "utf8"));
    for (const rec of reg.records ?? []) {
      if (
        rec.classification === "restricted_faculty_only" &&
        rec.eligibleForProduction === true
      ) {
        issues.push(
          `Register error: restricted record ${rec.id} marked eligibleForProduction=true`,
        );
      }
      if (
        rec.approvalStale === true ||
        rec.academicStatus === "revalidation_required"
      ) {
        issues.push(
          `Register integrity failed: ${rec.id} requires faculty revalidation`,
        );
      }
    }
  }

  if (isStrict && categories.lessons.checked === 0) {
    issues.push("No canonical lessons found for production release.");
  }

  // Enforce governance release gates cleanly without circular deployment dependency:
  // - 'candidate' validates Gates 1-5 (does NOT require Gate 6 or Gate 7 authorization).
  // - 'production' validates ALL 7 independent gates (Gates 1-7).
  const gates = releaseManifest.releaseGates ?? {};
  const candidateRequiredGates = [
    "gate1_technicalCompletion",
    "gate2_dependencySecurity",
    "gate3_repositoryPublication",
    "gate4_facultyAcademicApproval",
    "gate5_backupAndRecovery",
  ];
  const productionExtraGates = [
    "gate6_githubPublicationAuth",
    "gate7_websiteDeploymentAuth",
  ];
  if (isStrict) {
    const requiredKeys =
      mode === "production"
        ? [...candidateRequiredGates, ...productionExtraGates]
        : candidateRequiredGates;
    for (const gateKey of requiredKeys) {
      const gateVal = gates[gateKey];
      if (!gateVal || gateVal.cleared !== true) {
        issues.push(
          `Release gate ${gateKey} (${gateVal?.label ?? gateKey}) is not cleared (status=${String(gateVal?.status)})`,
        );
      }
    }
  }

  return {
    mode,
    categories,
    releaseGates: gates,
    issues,
  };
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href
) {
  const mode = process.argv[2] ?? process.env.BUILD_MODE ?? "review";
  const result = evaluateEligibility(mode);
  console.log(JSON.stringify(result, null, 2));
  if (
    (mode === "production" || mode === "candidate") &&
    result.issues.length > 0
  ) {
    console.error(
      `[eligibility] ${mode} build blocked: ${result.issues.length} unapproved item(s).`,
    );
    process.exit(1);
  }
}
