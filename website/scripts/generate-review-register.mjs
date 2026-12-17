import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";

const HEX64_RE = /^[a-f0-9]{64}$/i;

export function sha256File(filePath) {
  if (!fs.existsSync(filePath)) return null;
  return crypto
    .createHash("sha256")
    .update(fs.readFileSync(filePath))
    .digest("hex");
}

export function sha256Files(repoRoot, relPaths) {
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

function evaluateVersionBoundState(
  flagApproved,
  currentSha256,
  approvedSha256,
) {
  if (!flagApproved) {
    return {
      facultyApproved: false,
      academicStatus: "pending_review",
      eligibleForProduction: false,
      approvalStale: false,
    };
  }
  const hasValidHash =
    typeof approvedSha256 === "string" &&
    HEX64_RE.test(approvedSha256) &&
    currentSha256 === approvedSha256.toLowerCase();
  if (!hasValidHash) {
    return {
      facultyApproved: false,
      academicStatus: "revalidation_required",
      eligibleForProduction: false,
      approvalStale: true,
    };
  }
  return {
    facultyApproved: true,
    academicStatus: "faculty_approved",
    eligibleForProduction: true,
    approvalStale: false,
  };
}

export function buildFacultyReviewRegister(repoRoot) {
  const manifestPath = path.join(
    repoRoot,
    "docs",
    "RELEASE_APPROVAL_MANIFEST.json",
  );
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  const res = manifest.resources;
  const records = [];

  // 1. Lessons
  for (const l of res.lessons) {
    const full = path.join(repoRoot, l.path);
    const fm = matter(fs.readFileSync(full, "utf8")).data ?? {};
    const currentHash = sha256File(full);
    const flagApproved =
      l.facultyApproved === true &&
      fm.facultyApproved === true &&
      fm.status === "faculty_approved";
    const state = evaluateVersionBoundState(
      flagApproved,
      currentHash,
      l.approvedContentSha256,
    );
    records.push({
      id: `lesson-${l.id}`,
      category: "lessons",
      unit: Number(fm.unit ?? l.id.split(".")[0]),
      title: `Lesson ${l.id}: ${String(fm.title ?? "")}`,
      syllabusMapping: (fm.subtopics ?? []).join(", "),
      courseOutcomes: (fm.courseOutcomes ?? []).join(", "),
      path: l.path,
      contentSha256: currentHash,
      approvedContentSha256: l.approvedContentSha256 ?? null,
      technicalStatus: l.status,
      classification: "public_candidate",
      ...state,
    });
  }

  // 2. Labs
  for (const lab of res.labs) {
    const currentHash = sha256File(path.join(repoRoot, lab.path));
    const flagApproved =
      lab.facultyApproved === true && lab.status === "faculty_approved";
    const state = evaluateVersionBoundState(
      flagApproved,
      currentHash,
      lab.approvedContentSha256,
    );
    records.push({
      id: lab.id,
      category: "labs",
      unit: Math.ceil(Number(lab.id.replace("L", "")) / 3),
      title: `Interactive Lab ${lab.id}`,
      syllabusMapping: `Lab ${lab.id}`,
      courseOutcomes: "CO1–CO5",
      path: lab.path,
      contentSha256: currentHash,
      approvedContentSha256: lab.approvedContentSha256 ?? null,
      technicalStatus: lab.status,
      classification: "public_candidate",
      ...state,
    });
  }

  // 3. Practicals
  for (const pm of res.practicals.manifests) {
    const parsed = JSON.parse(
      fs.readFileSync(path.join(repoRoot, pm.manifestPath), "utf8"),
    );
    for (const p of parsed.practicals) {
      const currentHash = sha256File(path.join(repoRoot, p.filePath));
      const flagApproved =
        pm.parentApproved === true && p.facultyApproved === true;
      const state = evaluateVersionBoundState(
        flagApproved,
        currentHash,
        p.approvedContentSha256,
      );
      records.push({
        id: p.id,
        category: "practicals",
        unit: pm.unit,
        title: `${p.id}: ${p.title}`,
        syllabusMapping: (p.subtopics ?? []).join(", "),
        courseOutcomes: "Applied",
        path: p.filePath,
        contentSha256: currentHash,
        approvedContentSha256: p.approvedContentSha256 ?? null,
        technicalStatus: "technically_verified",
        classification: "public_candidate",
        ...state,
      });
    }
  }

  // 4. Notebooks
  const nbParsed = JSON.parse(
    fs.readFileSync(path.join(repoRoot, res.notebooks.manifestPath), "utf8"),
  );
  for (const nb of nbParsed.notebooks) {
    const currentHash = sha256File(path.join(repoRoot, nb.filePath));
    const flagApproved =
      res.notebooks.parentApproved === true && nb.facultyApproved === true;
    const state = evaluateVersionBoundState(
      flagApproved,
      currentHash,
      nb.approvedContentSha256,
    );
    records.push({
      id: nb.id,
      category: "notebooks",
      unit: nb.unit,
      title: `${nb.id}: ${nb.title}`,
      syllabusMapping: (nb.subtopics ?? []).join(", "),
      courseOutcomes: "CO1–CO5",
      path: nb.filePath,
      contentSha256: currentHash,
      approvedContentSha256: nb.approvedContentSha256 ?? null,
      technicalStatus: "technically_verified",
      classification: "public_candidate",
      ...state,
    });
  }

  // 5. Simple list categories
  const simpleCats = [
    ["mcqBanks", res.mcqBanks, "public_candidate"],
    ["assignments", res.assignments, "public_candidate"],
    ["questionBanks", res.questionBanks, "public_candidate"],
    ["mockExams", res.mockExams ?? [], "public_candidate"],
    ["revisionResources", res.revisionResources, "public_candidate"],
    ["facultyResources", res.facultyResources, "restricted_faculty_only"],
  ];
  for (const [catName, list, cls] of simpleCats) {
    for (const item of list) {
      const isRestricted =
        Boolean(item.restrictedToReview) || catName === "facultyResources";
      const currentHash = sha256File(path.join(repoRoot, item.path));
      if (isRestricted) {
        records.push({
          id: item.id,
          category: catName,
          unit: 0,
          title: `${item.id} (${path.basename(item.path)})`,
          syllabusMapping: "Units 1–4",
          courseOutcomes: "CO1–CO5",
          path: item.path,
          contentSha256: currentHash,
          approvedContentSha256: null,
          technicalStatus: item.status,
          academicStatus: "restricted",
          facultyApproved: Boolean(item.facultyApproved),
          classification: "restricted_faculty_only",
          eligibleForProduction: false,
          approvalStale: false,
        });
      } else {
        const flagApproved =
          item.facultyApproved === true && item.status === "faculty_approved";
        const state = evaluateVersionBoundState(
          flagApproved,
          currentHash,
          item.approvedContentSha256,
        );
        records.push({
          id: item.id,
          category: catName,
          unit: 0,
          title: `${item.id} (${path.basename(item.path)})`,
          syllabusMapping: "Units 1–4",
          courseOutcomes: "CO1–CO5",
          path: item.path,
          contentSha256: currentHash,
          approvedContentSha256: item.approvedContentSha256 ?? null,
          technicalStatus: item.status,
          classification: cls,
          ...state,
        });
      }
    }
  }

  // 6. Datasets
  const datasetsBundleSha = sha256Files(
    repoRoot,
    res.downloadableDatasets.files,
  );
  const dsState = evaluateVersionBoundState(
    res.downloadableDatasets.parentApproved === true,
    datasetsBundleSha,
    res.downloadableDatasets.approvedContentSha256,
  );
  for (const dsFile of res.downloadableDatasets.files) {
    records.push({
      id: `ds-${path.basename(dsFile)}`,
      category: "downloadableDatasets",
      unit: 0,
      title: `Dataset: ${path.basename(dsFile)}`,
      syllabusMapping: "Practicals / Notebooks",
      courseOutcomes: "CO1–CO5",
      path: dsFile,
      contentSha256: sha256File(path.join(repoRoot, dsFile)),
      approvedContentSha256:
        res.downloadableDatasets.approvedContentSha256 ?? null,
      technicalStatus: "technically_verified",
      classification: "public_candidate",
      ...dsState,
    });
  }

  // 7. Mini Projects & Capstone
  for (const mp of res.miniProjects ?? []) {
    const currentHash = sha256Files(repoRoot, mp.files);
    const flagApproved =
      mp.facultyApproved === true && mp.status === "faculty_approved";
    const state = evaluateVersionBoundState(
      flagApproved,
      currentHash,
      mp.approvedContentSha256,
    );
    records.push({
      id: mp.id,
      category: "miniProjects",
      unit: mp.unit,
      title: mp.title,
      syllabusMapping: `Unit ${mp.unit}`,
      courseOutcomes: `Unit ${mp.unit} Project`,
      path: mp.baseDir,
      contentSha256: currentHash,
      approvedContentSha256: mp.approvedContentSha256 ?? null,
      technicalStatus: mp.status,
      classification: "public_candidate",
      ...state,
    });
  }

  if (res.capstone) {
    const cap = res.capstone;
    const currentHash = sha256Files(repoRoot, cap.files);
    const flagApproved =
      cap.facultyApproved === true && cap.status === "faculty_approved";
    const state = evaluateVersionBoundState(
      flagApproved,
      currentHash,
      cap.approvedContentSha256,
    );
    records.push({
      id: cap.id,
      category: "capstone",
      unit: 4,
      title: cap.title,
      syllabusMapping: "Units 1–4 Integrated",
      courseOutcomes: "CO1–CO5",
      path: cap.baseDir,
      contentSha256: currentHash,
      approvedContentSha256: cap.approvedContentSha256 ?? null,
      technicalStatus: cap.status,
      classification: "public_candidate",
      ...state,
    });
  }

  // 8. Derived Student eBooks
  const ebookManifestPath = path.join(
    repoRoot,
    "6_eBooks_ExtraResources",
    "Student_eBook",
    "ebook.manifest.json",
  );
  if (fs.existsSync(ebookManifestPath)) {
    const em = JSON.parse(fs.readFileSync(ebookManifestPath, "utf8"));
    for (const art of em.artifacts ?? []) {
      const pdfRel = `6_eBooks_ExtraResources/Student_eBook/dist/${art.fileName}`;
      records.push({
        id: art.id,
        category: "ebooks",
        unit: art.units.length === 1 ? art.units[0] : 0,
        title: art.title,
        syllabusMapping: `Units ${art.units.join(", ")} (Derived PDF)`,
        courseOutcomes: "Inherited from constituents",
        path: pdfRel,
        contentSha256:
          sha256File(path.join(repoRoot, pdfRel)) ?? "not_yet_generated",
        approvedContentSha256: null,
        technicalStatus: "technically_verified",
        academicStatus: "not_eligible_for_publication",
        facultyApproved: false,
        classification: "derived_public_candidate",
        eligibleForProduction: false,
        approvalStale: false,
      });
    }
  }

  return {
    schemaVersion: "1.0.0",
    generatedAt: new Date().toISOString(),
    releaseCandidateVersion: manifest.releaseCandidateVersion ?? "1.0.0-rc.1",
    policyNote:
      "Academic review register enforces SHA-256 content snapshots bound to approvedContentSha256. Modifying an approved resource or missing its hash forces revalidation_required until re-approved.",
    totalRecords: records.length,
    releaseGates: manifest.releaseGates ?? {},
    records,
  };
}

if (
  process.argv[1] &&
  import.meta.url.endsWith(path.basename(process.argv[1]))
) {
  const repoRoot = path.resolve(
    process.env.CLOUDML_REPO_ROOT ?? path.resolve(process.cwd(), ".."),
  );
  const register = buildFacultyReviewRegister(repoRoot);
  const outPath = path.join(repoRoot, "docs", "FACULTY_REVIEW_REGISTER.json");
  fs.writeFileSync(outPath, JSON.stringify(register, null, 2) + "\n", "utf8");
  console.log(
    `[review-register] Wrote ${register.totalRecords} review records to docs/FACULTY_REVIEW_REGISTER.json`,
  );
}
