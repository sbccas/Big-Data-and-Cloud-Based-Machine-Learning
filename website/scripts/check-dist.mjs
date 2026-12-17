import fs from "node:fs";
import path from "node:path";

const DIST_DIR = path.resolve(
  process.cwd(),
  process.env.CLOUDML_DIST_DIR ?? "dist",
);
const REPO_ROOT = path.resolve(
  process.env.CLOUDML_REPO_ROOT ?? path.resolve(process.cwd(), ".."),
);
const BASE_PREFIX = "/Big-Data-and-Cloud-Based-Machine-Learning";
const MODE = process.env.BUILD_MODE ?? "review";
const IS_NON_REVIEW = MODE === "production" || MODE === "candidate";

if (!fs.existsSync(DIST_DIR)) {
  console.error("[check:dist] dist/ directory not found.");
  process.exit(1);
}

const requiredPages = [
  "index.html",
  "units/index.html",
  "units/unit-1/index.html",
  "units/unit-2/index.html",
  "units/unit-3/index.html",
  "units/unit-4/index.html",
  "labs/index.html",
  "practicals/index.html",
  "notebooks/index.html",
  "assessments/index.html",
  "getting-started/index.html",
  "exam-preparation/index.html",
  "ebooks/index.html",
  "projects/index.html",
  "projects/mini-project-1/index.html",
  "projects/mini-project-2/index.html",
  "projects/mini-project-3/index.html",
  "projects/capstone/index.html",
  "revision/index.html",
  "my-learning/index.html",
  ...(MODE === "review" ? ["faculty/index.html"] : []),
  "about/index.html",
  "search/index.html",
];

const errors = [];

for (const rel of requiredPages) {
  const full = path.join(DIST_DIR, rel);
  if (!fs.existsSync(full)) {
    errors.push(`Missing required built page: dist/${rel}`);
  }
}

const pagefindJs = path.join(DIST_DIR, "pagefind", "pagefind.js");
if (!fs.existsSync(pagefindJs)) {
  errors.push("Missing Pagefind index: dist/pagefind/pagefind.js");
}

for (const brandRel of [
  "favicon.svg",
  "manifest.webmanifest",
  "icons/apple-touch-icon.png",
  "icons/icon-192.png",
  "share/social-banner.jpg",
  "share/course-banner.jpg",
]) {
  if (!fs.existsSync(path.join(DIST_DIR, brandRel))) {
    errors.push(`Missing brand/social asset: dist/${brandRel}`);
  }
}

const socialBannerPath = path.join(DIST_DIR, "share", "social-banner.jpg");
if (
  fs.existsSync(socialBannerPath) &&
  fs.statSync(socialBannerPath).size > 307_200
) {
  errors.push(
    `Social preview image exceeds 300 KB WhatsApp limit: ${fs.statSync(socialBannerPath).size} bytes`,
  );
}

const rootIndexPath = path.join(DIST_DIR, "index.html");
if (fs.existsSync(rootIndexPath)) {
  const indexRaw = fs.readFileSync(rootIndexPath, "utf8");
  for (const requiredTag of [
    'property="og:image"',
    'property="og:title"',
    'property="og:description"',
    'name="twitter:image"',
    'rel="icon"',
    'rel="apple-touch-icon"',
  ]) {
    if (!indexRaw.includes(requiredTag)) {
      errors.push(`dist/index.html missing required metadata: ${requiredTag}`);
    }
  }
}

function walkFiles(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkFiles(p));
    } else {
      out.push(p);
    }
  }
  return out;
}

const allDistFiles = walkFiles(DIST_DIR);
const htmlFiles = allDistFiles.filter((f) => f.endsWith(".html"));
const jsFiles = allDistFiles.filter((f) => f.endsWith(".js"));
const linkRegex =
  /(?:href|src)="(\/Big-Data-and-Cloud-Based-Machine-Learning\/[^"#?]*)/g;
const secretPatterns = [
  /AIza[0-9A-Za-z\-_]{35}/,
  /sk-[0-9A-Za-z]{20,}/,
  /ghp_[0-9A-Za-z]{30,}/,
  /-----BEGIN (?:RSA |EC )?PRIVATE KEY-----/,
];

// Restricted faculty guides must NEVER exist anywhere inside dist/
for (const distFile of allDistFiles) {
  const baseName = path.basename(distFile);
  if (
    baseName === "Unit-1_Faculty_Teaching_Guide.md" ||
    baseName === "Unit-2_Faculty_Teaching_Guide.md" ||
    baseName === "Unit-3_Faculty_Teaching_Guide.md" ||
    baseName === "Unit-4_Faculty_Teaching_Guide.md" ||
    baseName === "FACULTY_ONLY_Mock_Exam_Answer_Keys.md" ||
    baseName === "RELEASE_APPROVAL_MANIFEST.json"
  ) {
    errors.push(
      `Restricted repository file leaked into dist: ${path.relative(DIST_DIR, distFile)}`,
    );
  }
}

let releaseManifest = null;
const manifestPath = path.join(
  REPO_ROOT,
  "docs",
  "RELEASE_APPROVAL_MANIFEST.json",
);
if (fs.existsSync(manifestPath)) {
  releaseManifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
}

if (IS_NON_REVIEW) {
  if (fs.existsSync(path.join(DIST_DIR, "faculty"))) {
    errors.push(
      `Restricted /faculty/ route leaked into ${MODE} output: dist/faculty/`,
    );
  }
  // Restricted faculty markers must NEVER appear in HTML, JS chunks, or Pagefind index
  const textScanFiles = allDistFiles.filter(
    (f) =>
      /\.(html|js|mjs|json|css|txt|md)$/i.test(f) ||
      f.includes(`${path.sep}pagefind${path.sep}`),
  );
  const forbiddenMarkers = [
    "Faculty Teaching Guide",
    "Unit-1_Faculty_Teaching_Guide.md",
    "Unit-2_Faculty_Teaching_Guide.md",
    "Unit-3_Faculty_Teaching_Guide.md",
    "Unit-4_Faculty_Teaching_Guide.md",
    "FACULTY_ONLY_Mock_Exam_Answer_Keys.md",
    "FACULTY ONLY — Supplementary Mock Examination",
    "Faculty Academic Review Centre",
    "FacultyReviewCentre",
    "Comprehensive Academic Review Register",
    "Export Faculty Checklist",
    "/Big-Data-and-Cloud-Based-Machine-Learning/faculty/",
    "RESTRICTED_FACULTY_MARKER",
    "LOCAL REVIEW BUILD",
    ...(MODE === "production" ? ["CANDIDATE VALIDATION ARTIFACT"] : []),
  ];
  for (const tf of textScanFiles) {
    const raw = fs.readFileSync(tf, "utf8");
    for (const marker of forbiddenMarkers) {
      if (raw.includes(marker)) {
        errors.push(
          `Restricted marker "${marker}" leaked into ${MODE} output: ${path.relative(DIST_DIR, tf)}`,
        );
      }
    }
  }

  // Check Iris fixture exclusion across L06, L08, L09, L11, L12 when unapproved
  const fixtureLabIds = ["L06", "L08", "L09", "L11", "L12"];
  const anyFixtureLabUnapproved = fixtureLabIds.some((id) => {
    const entry = releaseManifest?.resources?.labs?.find((l) => l.id === id);
    return !(
      entry?.facultyApproved === true && entry?.status === "faculty_approved"
    );
  });
  if (anyFixtureLabUnapproved) {
    for (const codeFile of [...htmlFiles, ...jsFiles]) {
      const raw = fs.readFileSync(codeFile, "utf8");
      if (raw.includes("multinomial_softmax") || raw.includes("IRIS-07")) {
        errors.push(
          `Unapproved Iris fixture leaked into ${path.relative(DIST_DIR, codeFile)}`,
        );
      }
    }
  }
}

for (const htmlFile of htmlFiles) {
  const content = fs.readFileSync(htmlFile, "utf8");

  for (const pattern of secretPatterns) {
    if (pattern.test(content)) {
      errors.push(
        `Potential secret pattern matched in ${path.relative(DIST_DIR, htmlFile)}`,
      );
    }
  }

  if (IS_NON_REVIEW) {
    if (
      content.includes("Status: technically verified") ||
      content.includes("Status: awaiting academic review")
    ) {
      errors.push(
        `Unapproved marker leaked into ${MODE} HTML: ${path.relative(DIST_DIR, htmlFile)}`,
      );
    }
  }

  let match;
  while ((match = linkRegex.exec(content)) !== null) {
    const urlPath = match[1];
    if (urlPath.startsWith(`${BASE_PREFIX}/pagefind/`)) continue;
    const relTarget = urlPath.slice(BASE_PREFIX.length).replace(/^\/+/, "");
    const candidateFile = path.join(DIST_DIR, relTarget);
    const candidateIndex = path.join(DIST_DIR, relTarget, "index.html");
    if (!fs.existsSync(candidateFile) && !fs.existsSync(candidateIndex)) {
      errors.push(
        `Broken base-path reference "${urlPath}" in ${path.relative(DIST_DIR, htmlFile)}`,
      );
    }
  }
}

if (errors.length > 0) {
  console.error(`[check:dist] Failed with ${errors.length} error(s):`);
  for (const err of errors.slice(0, 25)) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

console.log(
  `[check:dist] Passed (${htmlFiles.length} HTML files verified, Pagefind present, zero broken base-path links).`,
);
