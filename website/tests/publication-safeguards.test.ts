import { describe, expect, it } from "vitest";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import { execFileSync, spawn } from "node:child_process";
import { chromium } from "@playwright/test";
import {
  computeFilesSha256,
  computeSha256,
  evaluateEligibility,
} from "../scripts/eligibility.mjs";
import { buildFacultyReviewRegister } from "../scripts/generate-review-register.mjs";
import { evaluateEbookConstituents } from "../scripts/generate-ebook.mjs";
import { syncPublicResources } from "../scripts/sync-public-resources.mjs";

function resolvePythonBin(): string {
  const winVenv = path.join(
    path.resolve(process.cwd(), ".."),
    ".venv",
    "Scripts",
    "python.exe",
  );
  if (fs.existsSync(winVenv)) return winVenv;
  const nixVenv = path.join(
    path.resolve(process.cwd(), ".."),
    ".venv",
    "bin",
    "python",
  );
  if (fs.existsSync(nixVenv)) return nixVenv;
  return "python";
}

function cleanBuildEnv(extra: Record<string, string>): NodeJS.ProcessEnv {
  const env = { ...process.env };
  for (const key of Object.keys(env)) {
    if (/^(VITEST|TEST$|NODE_ENV$|BASE_URL$|MODE$|npm_)/i.test(key)) {
      delete env[key];
    }
  }
  return { ...env, ...extra };
}

function runAsync(
  cmd: string,
  args: string[],
  options: { cwd: string; env: NodeJS.ProcessEnv },
): Promise<{ status: number | null; stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, {
      cwd: options.cwd,
      env: options.env,
      shell: process.platform === "win32",
    });
    let stdout = "";
    let stderr = "";
    child.stdout?.on("data", (d) => {
      stdout += String(d);
    });
    child.stderr?.on("data", (d) => {
      stderr += String(d);
    });
    child.on("error", reject);
    child.on("close", (status) => {
      resolve({ status, stdout, stderr });
    });
  });
}

const WEBSITE_DIR = process.cwd();
const REAL_REPO_ROOT = path.resolve(WEBSITE_DIR, "..");

function cloneAcademicDirsToTemp(tmpRepo: string) {
  const dirs = [
    "1_Syllabus",
    "2_Lecture_Notes",
    "3_Projects_Presentations",
    "4_Assignments",
    "5_QuestionBank",
    "6_eBooks_ExtraResources",
    "datasets",
    "notebooks",
  ];
  for (const d of dirs) {
    fs.cpSync(path.join(REAL_REPO_ROOT, d), path.join(tmpRepo, d), {
      recursive: true,
    });
  }
  fs.cpSync(
    path.join(REAL_REPO_ROOT, "website", "src", "components", "labs"),
    path.join(tmpRepo, "website", "src", "components", "labs"),
    { recursive: true },
  );
  fs.mkdirSync(path.join(tmpRepo, "docs"), { recursive: true });
  fs.cpSync(
    path.join(REAL_REPO_ROOT, "docs", "RELEASE_APPROVAL_MANIFEST.json"),
    path.join(tmpRepo, "docs", "RELEASE_APPROVAL_MANIFEST.json"),
  );
  fs.cpSync(
    path.join(REAL_REPO_ROOT, "docs", "CAPSTONE_ARCHITECTURE.md"),
    path.join(tmpRepo, "docs", "CAPSTONE_ARCHITECTURE.md"),
  );
}

function approveAllStudentFixtureMaterials(tmpRepo: string) {
  // 1. Flip Markdown frontmatter only inside isolated tmpRepo
  for (const unit of ["Unit-1", "Unit-2", "Unit-3", "Unit-4"]) {
    const unitDir = path.join(tmpRepo, "2_Lecture_Notes", unit);
    for (const f of fs.readdirSync(unitDir).filter((x) => x.endsWith(".md"))) {
      const p = path.join(unitDir, f);
      const raw = fs.readFileSync(p, "utf8");
      fs.writeFileSync(
        p,
        raw
          .replace(
            /status:\s*["']?(?:technically_verified|awaiting_academic_review)["']?/g,
            'status: "faculty_approved"',
          )
          .replace(/facultyApproved:\s*false/g, "facultyApproved: true"),
        "utf8",
      );
    }
  }

  // 2. Flip Practical & Notebook manifests inside tmpRepo with real version-bound SHA-256 hashes
  for (const unit of ["Unit-1", "Unit-2", "Unit-3", "Unit-4"]) {
    const pmPath = path.join(
      tmpRepo,
      "3_Projects_Presentations",
      "Practical_Programs",
      unit,
      "manifest.json",
    );
    const pm = JSON.parse(fs.readFileSync(pmPath, "utf8"));
    pm.practicals = pm.practicals.map((item: Record<string, unknown>) => ({
      ...item,
      status: "faculty_approved",
      facultyApproved: true,
      approvedContentSha256: computeSha256(
        path.join(tmpRepo, String(item.filePath)),
      ),
    }));
    fs.writeFileSync(pmPath, JSON.stringify(pm, null, 2), "utf8");
  }

  const nbPath = path.join(tmpRepo, "notebooks", "manifest.json");
  const nbm = JSON.parse(fs.readFileSync(nbPath, "utf8"));
  nbm.notebooks = nbm.notebooks.map((item: Record<string, unknown>) => ({
    ...item,
    status: "faculty_approved",
    facultyApproved: true,
    approvedContentSha256: computeSha256(
      path.join(tmpRepo, String(item.filePath)),
    ),
  }));
  fs.writeFileSync(nbPath, JSON.stringify(nbm, null, 2), "utf8");

  // 3. Flip MCQ JSONs inside tmpRepo
  for (const unit of [1, 2, 3, 4]) {
    const qbPath = path.join(
      tmpRepo,
      "5_QuestionBank",
      `unit-${unit}-mcqs.json`,
    );
    const qb = JSON.parse(fs.readFileSync(qbPath, "utf8"));
    qb.status = "faculty_approved";
    qb.facultyApproved = true;
    fs.writeFileSync(qbPath, JSON.stringify(qb, null, 2), "utf8");
  }

  // 4. Inject restricted canary inside faculty guides (must NEVER appear in production output)
  fs.mkdirSync(path.join(tmpRepo, "6_eBooks_ExtraResources"), {
    recursive: true,
  });
  for (const unit of [1, 2, 3, 4]) {
    const fgPath = path.join(
      tmpRepo,
      "6_eBooks_ExtraResources",
      `Unit-${unit}_Faculty_Teaching_Guide.md`,
    );
    const existing = fs.existsSync(fgPath)
      ? fs.readFileSync(fgPath, "utf8")
      : "";
    fs.writeFileSync(
      fgPath,
      `${existing}\n\nRESTRICTED_FACULTY_MARKER_B02_UNIT_${unit}\nZQVXWPLM99${unit}\n`,
      "utf8",
    );
  }

  // 5. Approve manifest inside tmpRepo while keeping facultyResources restrictedToReview: true
  const manifestPath = path.join(
    tmpRepo,
    "docs",
    "RELEASE_APPROVAL_MANIFEST.json",
  );
  const m = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  const approveList = (arr: Array<Record<string, unknown>>) =>
    arr.map((x) => {
      if (x.status === "planned") return x;
      const relPath = typeof x.path === "string" ? x.path : null;
      const multiFiles = Array.isArray(x.files) ? (x.files as string[]) : null;
      const hashValue = relPath
        ? computeSha256(path.join(tmpRepo, relPath))
        : multiFiles
          ? computeFilesSha256(tmpRepo, multiFiles)
          : undefined;
      return {
        ...x,
        status: "faculty_approved",
        facultyApproved: true,
        ...(hashValue ? { approvedContentSha256: hashValue } : {}),
      };
    });

  m.resources.lessons = approveList(m.resources.lessons);
  m.resources.labs = approveList(m.resources.labs);
  m.resources.practicals.manifests = m.resources.practicals.manifests.map(
    (x: Record<string, unknown>) => ({ ...x, parentApproved: true }),
  );
  m.resources.notebooks.parentApproved = true;
  m.resources.mcqBanks = approveList(m.resources.mcqBanks);
  m.resources.assignments = approveList(m.resources.assignments);
  m.resources.questionBanks = approveList(m.resources.questionBanks);
  m.resources.mockExams = approveList(m.resources.mockExams ?? []);
  m.resources.revisionResources = approveList(m.resources.revisionResources);
  // Keep facultyResources restrictedToReview: true (permanently excluded regardless of facultyApproved)
  m.resources.facultyResources = m.resources.facultyResources.map(
    (x: Record<string, unknown>) => ({
      ...x,
      status: "faculty_approved",
      facultyApproved: true,
      restrictedToReview: true,
    }),
  );
  m.resources.downloadableDatasets.parentApproved = true;
  m.resources.downloadableDatasets.approvedContentSha256 = computeFilesSha256(
    tmpRepo,
    m.resources.downloadableDatasets.files,
  );
  m.resources.miniProjects = approveList(m.resources.miniProjects);
  m.resources.capstone = {
    ...m.resources.capstone,
    status: "faculty_approved",
    facultyApproved: true,
    approvedContentSha256: computeFilesSha256(
      tmpRepo,
      m.resources.capstone.files,
    ),
  };
  if (m.releaseGates && typeof m.releaseGates === "object") {
    for (const k of Object.keys(m.releaseGates)) {
      m.releaseGates[k] = {
        ...m.releaseGates[k],
        cleared: true,
        status: "synthetic_fixture_cleared",
      };
    }
  }
  fs.writeFileSync(manifestPath, JSON.stringify(m, null, 2), "utf8");
}

function walkAllFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkAllFiles(full));
    else out.push(full);
  }
  return out;
}

describe("B-02: isolated positive and negative publication eligibility verification", () => {
  it("tests scenarios 2, 3, 6, 8, and 10 cleanly in isolated temp fixtures without mutating real repo", async () => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "cloudml-b02-meta-"));
    try {
      const tmpRepo = path.join(tmpRoot, "repo");
      cloneAcademicDirsToTemp(tmpRepo);
      approveAllStudentFixtureMaterials(tmpRepo);

      // Case 1 (metadata): All required fixture resources approved -> passes cleanly
      const passEval = evaluateEligibility("production", { repoRoot: tmpRepo });
      expect(passEval.issues).toEqual([]);

      // Case 5 vs 6: Approved downloads included; unapproved excluded
      const approvedPub = path.join(tmpRoot, "pub_ok", "resources");
      const syncOk = syncPublicResources("production", {
        repoRoot: tmpRepo,
        publicResourcesDir: approvedPub,
      });
      expect(syncOk.copied).toContain(
        "practicals/p11_train_classification_model.py",
      );
      expect(syncOk.copied).toContain("datasets/iris_new_samples.csv");
      expect(syncOk.copied).toContain("packages/unit-2-practicals-package.zip");
      expect(syncOk.copied).toContain(
        "packages/mp01-iris-model-deployment-package.zip",
      );

      // Flip downloadableDatasets + MP01 back to unapproved -> excluded from syncPublicResources("production")
      const mPath = path.join(
        tmpRepo,
        "docs",
        "RELEASE_APPROVAL_MANIFEST.json",
      );
      const m = JSON.parse(fs.readFileSync(mPath, "utf8"));
      m.resources.downloadableDatasets.parentApproved = false;
      m.resources.miniProjects[0].facultyApproved = false;
      fs.writeFileSync(mPath, JSON.stringify(m, null, 2), "utf8");

      const unapprovedPub = path.join(tmpRoot, "pub_blocked", "resources");
      const syncBlocked = syncPublicResources("production", {
        repoRoot: tmpRepo,
        publicResourcesDir: unapprovedPub,
      });
      expect(syncBlocked.copied).not.toContain("datasets/iris_new_samples.csv");
      expect(syncBlocked.copied).not.toContain(
        "packages/unit-2-practicals-package.zip",
      );
      expect(syncBlocked.copied).not.toContain(
        "packages/mp01-iris-model-deployment-package.zip",
      );

      // Case 2: One required resource unapproved -> eligibility fails
      const failOne = evaluateEligibility("production", { repoRoot: tmpRepo });
      expect(failOne.issues.length).toBeGreaterThan(0);

      // Case 2b: Individual practical unapproval blocks Unit-4 ZIP package in production
      const u4PracPath = path.join(
        tmpRepo,
        "3_Projects_Presentations",
        "Practical_Programs",
        "Unit-4",
        "manifest.json",
      );
      const u4Prac = JSON.parse(fs.readFileSync(u4PracPath, "utf8"));
      u4Prac.practicals[0].facultyApproved = false;
      fs.writeFileSync(u4PracPath, JSON.stringify(u4Prac, null, 2), "utf8");
      const syncU4Blocked = syncPublicResources("production", {
        repoRoot: tmpRepo,
        publicResourcesDir: path.join(tmpRoot, "pub_u4_blocked", "resources"),
      });
      expect(syncU4Blocked.copied).not.toContain(
        "packages/unit-4-practicals-package.zip",
      );
      expect(syncU4Blocked.copied).not.toContain(
        "practicals/p31_basic_flask_application.py",
      );

      // Case 2c: Unapproved eBook constituent blocks derived eBook approval even when other items pass
      const ebookManifest = JSON.parse(
        fs.readFileSync(
          path.join(
            tmpRepo,
            "6_eBooks_ExtraResources",
            "Student_eBook",
            "ebook.manifest.json",
          ),
          "utf8",
        ),
      );
      const u4Book = ebookManifest.artifacts.find(
        (a: { id: string }) => a.id === "student-ebook-unit-4",
      );
      expect(evaluateEbookConstituents(u4Book, tmpRepo).approved).toBe(false);

      // Case 2d: Approving all academic materials while leaving security/repository/publication gates uncleared MUST still fail production eligibility
      const gateOnlyTmp = path.join(tmpRoot, "gate_check");
      cloneAcademicDirsToTemp(gateOnlyTmp);
      approveAllStudentFixtureMaterials(gateOnlyTmp);
      const gPath = path.join(
        gateOnlyTmp,
        "docs",
        "RELEASE_APPROVAL_MANIFEST.json",
      );
      const gm = JSON.parse(fs.readFileSync(gPath, "utf8"));
      gm.releaseGates.gate2_dependencySecurity.cleared = false;
      gm.releaseGates.gate3_repositoryPublication.cleared = false;
      fs.writeFileSync(gPath, JSON.stringify(gm, null, 2), "utf8");
      const gateBlocked = evaluateEligibility("production", {
        repoRoot: gateOnlyTmp,
      });
      expect(
        gateBlocked.issues.some((i) => i.includes("gate2_dependencySecurity")),
      ).toBe(true);
      expect(
        gateBlocked.issues.some((i) =>
          i.includes("gate3_repositoryPublication"),
        ),
      ).toBe(true);

      // Case 2e: SHA-256 tamper protection invalidates post-approval content modification (revalidation required)
      for (const gateKey of Object.keys(gm.releaseGates)) {
        gm.releaseGates[gateKey].cleared = true;
      }
      const u1LessonEntry = gm.resources.lessons.find(
        (l: { id: string }) => l.id === "1.1",
      );
      u1LessonEntry.approvedContentSha256 = "0".repeat(64);
      fs.writeFileSync(gPath, JSON.stringify(gm, null, 2), "utf8");
      const tamperCheck = evaluateEligibility("production", {
        repoRoot: gateOnlyTmp,
      });
      expect(
        tamperCheck.issues.some((i) =>
          i.includes(
            "Integrity check failed: Unit-1/1.1_Introduction_to_Cloud_Computing.md modified after faculty approval",
          ),
        ),
      ).toBe(true);

      // Case 10: Newly added unregistered academic lesson -> detected in both review & production
      const extraLesson = path.join(
        tmpRepo,
        "2_Lecture_Notes",
        "Unit-2",
        "2.9_Unregistered_Lesson.md",
      );
      fs.writeFileSync(
        extraLesson,
        "---\nid: '2.9'\nslug: 'unit-2/2-9-unregistered'\nunit: 2\nunitTitle: 'Test'\ntopicGroup: '2.4'\ntitle: 'Unregistered'\nsubtopics: ['2.4.1']\ncourseOutcomes: ['CO3']\nfunctionsCovered: []\nprerequisites: []\nobjectives: ['Test']\nestimatedMinutes: 5\nstatus: 'faculty_approved'\nfacultyApproved: true\nauthor: 'Test'\n---\nTest body",
        "utf8",
      );
      const unregisteredReview = evaluateEligibility("review", {
        repoRoot: tmpRepo,
      });
      expect(
        unregisteredReview.issues.some((i) =>
          i.includes("missing from RELEASE_APPROVAL_MANIFEST.json"),
        ),
      ).toBe(true);

      // Case 3b: Missing individual entry inside RELEASE_APPROVAL_MANIFEST.json (lesson & MCQ bank)
      const partialManifest = JSON.parse(fs.readFileSync(mPath, "utf8"));
      partialManifest.resources.lessons =
        partialManifest.resources.lessons.filter(
          (l: { id: string }) => l.id !== "4.4",
        );
      partialManifest.resources.mcqBanks =
        partialManifest.resources.mcqBanks.filter(
          (b: { id: string }) => b.id !== "unit-4-quiz",
        );
      fs.writeFileSync(mPath, JSON.stringify(partialManifest, null, 2), "utf8");
      const missingSingleEntry = evaluateEligibility("production", {
        repoRoot: tmpRepo,
      });
      expect(
        missingSingleEntry.issues.some((i) =>
          i.includes(
            "Lesson Unit-4/4.4_Practical_Commands_and_Functions.md missing",
          ),
        ),
      ).toBe(true);
      expect(
        missingSingleEntry.issues.some((i) =>
          i.includes("MCQ bank unit-4-mcqs.json missing"),
        ),
      ).toBe(true);

      // Case 3: Missing approval manifest -> fails safely
      fs.rmSync(mPath);
      const missingManifest = evaluateEligibility("production", {
        repoRoot: tmpRepo,
      });
      expect(missingManifest.issues).toContain(
        "Missing docs/RELEASE_APPROVAL_MANIFEST.json",
      );

      // Case 8: Stale review dist/ cannot survive a failed build:prod
      const staleDist = path.join(tmpRoot, "stale_dist");
      fs.mkdirSync(staleDist, { recursive: true });
      fs.writeFileSync(
        path.join(staleDist, "stale-review.html"),
        "STALE_REVIEW_HTML",
        "utf8",
      );
      const prodFailRes = await runAsync(
        "node",
        ["scripts/build.mjs", "production"],
        {
          cwd: WEBSITE_DIR,
          env: {
            ...process.env,
            CLOUDML_REPO_ROOT: REAL_REPO_ROOT,
            CLOUDML_DIST_DIR: staleDist,
            CLOUDML_PUBLIC_DIR: path.join(tmpRoot, "stale_pub"),
          },
        },
      );
      expect(prodFailRes.status).toBe(1);
      expect(fs.existsSync(staleDist)).toBe(false);
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  }, 30000);

  it("tests real synthetic production astro build (cases 1, 4, 5, 7, 9): passes when approved, excludes restricted guides, search text, and unapproved fixture JS", async () => {
    const tmpRoot = fs.mkdtempSync(
      path.join(os.tmpdir(), "cloudml-b02-build-"),
    );
    try {
      const tmpRepo = path.join(tmpRoot, "repo");
      cloneAcademicDirsToTemp(tmpRepo);
      approveAllStudentFixtureMaterials(tmpRepo);

      const synthDist = path.join(tmpRoot, "dist_prod");
      const synthPublic = path.join(tmpRoot, "pub_prod");
      fs.mkdirSync(synthPublic, { recursive: true });

      // Positive production build (Cases 1, 4, 5, 9)
      const buildRes = await runAsync(
        "node",
        ["scripts/build.mjs", "production"],
        {
          cwd: WEBSITE_DIR,
          env: cleanBuildEnv({
            CLOUDML_REPO_ROOT: tmpRepo,
            CLOUDML_PUBLIC_DIR: synthPublic,
            CLOUDML_DIST_DIR: synthDist,
          }),
        },
      );
      expect(buildRes.status, `${buildRes.stdout}\n${buildRes.stderr}`).toBe(0);
      expect(fs.existsSync(path.join(synthDist, "faculty"))).toBe(false);
      for (const bf of walkAllFiles(synthDist)) {
        if (/\.(html|js)$/i.test(bf)) {
          const code = fs.readFileSync(bf, "utf8");
          expect(code).not.toContain("FacultyReviewCentre");
          expect(code).not.toContain("Faculty Academic Review Centre");
          expect(code).not.toContain(
            "/Big-Data-and-Cloud-Based-Machine-Learning/faculty/",
          );
        }
      }
      for (const expectedZip of [
        "unit-2-practicals-package.zip",
        "unit-3-practicals-package.zip",
        "unit-4-practicals-package.zip",
        "mp01-iris-model-deployment-package.zip",
        "mp02-cloud-batch-prediction-package.zip",
        "mp03-flask-ml-prediction-api-package.zip",
        "capstone-cloud-ml-service-package.zip",
      ]) {
        const zipFullPath = path.join(
          synthDist,
          "resources",
          "packages",
          expectedZip,
        );
        expect(fs.existsSync(zipFullPath)).toBe(true);
        // Inspect archive interior directly using Python zipfile (execFileSync avoids shell quoting)
        const zipCount = execFileSync(
          resolvePythonBin(),
          [
            "-c",
            "import sys, zipfile; z=zipfile.ZipFile(sys.argv[1]); names=z.namelist(); assert len(names)>=3; " +
              "bad=[n for n in names if 'Faculty_Teaching_Guide' in n or n.endswith(('.pkl','.joblib'))]; assert not bad, bad; " +
              "leaks=[n for n in names if 'RESTRICTED_FACULTY_MARKER' in z.read(n).decode('utf-8','ignore')]; assert not leaks, leaks; " +
              "print(len(names))",
            zipFullPath,
          ],
          { cwd: WEBSITE_DIR, encoding: "utf8" },
        );
        expect(Number(zipCount.trim())).toBeGreaterThanOrEqual(3);
      }

      // Query real WASM Pagefind search index in headless Chromium against synthDist
      const basePrefix = "/Big-Data-and-Cloud-Based-Machine-Learning";
      const mimeMap: Record<string, string> = {
        ".html": "text/html; charset=utf-8",
        ".js": "application/javascript; charset=utf-8",
        ".mjs": "application/javascript; charset=utf-8",
        ".css": "text/css; charset=utf-8",
        ".json": "application/json; charset=utf-8",
        ".wasm": "application/wasm",
      };
      const serverErrors: string[] = [];
      const server = http.createServer((req, res) => {
        const reqPath = (req.url || "/").split("?")[0];
        if (!reqPath.startsWith(basePrefix)) {
          serverErrors.push(`404 no-prefix: ${reqPath}`);
          res.statusCode = 404;
          res.end("Not found");
          return;
        }
        const rel = decodeURIComponent(
          reqPath.slice(basePrefix.length).replace(/^\/+/, ""),
        );
        let target = path.join(synthDist, rel);
        if (fs.existsSync(target) && fs.statSync(target).isDirectory()) {
          target = path.join(target, "index.html");
        }
        if (!fs.existsSync(target) || fs.statSync(target).isDirectory()) {
          serverErrors.push(`404 missing: ${rel}`);
          res.statusCode = 404;
          res.end("Not found");
          return;
        }
        const ext = path.extname(target).toLowerCase();
        res.setHeader(
          "Content-Type",
          mimeMap[ext] ?? "application/octet-stream",
        );
        fs.createReadStream(target).pipe(res);
      });
      await new Promise<void>((resolve) =>
        server.listen(0, "127.0.0.1", () => resolve()),
      );
      const addr = server.address();
      const port = typeof addr === "object" && addr ? addr.port : 0;
      const browser = await chromium.launch();
      try {
        const page = await browser.newPage();
        const pageErrors: string[] = [];
        page.on("pageerror", (e) => pageErrors.push(e.message));
        page.on("console", (m) => {
          if (m.type() === "error") pageErrors.push(m.text());
        });
        await page.goto(`http://127.0.0.1:${port}${basePrefix}/search/`, {
          waitUntil: "networkidle",
        });
        const searchInput = page.locator("#site-search-input");
        const statusEl = page.locator("#search-status");
        for (const validQuery of ["StandardScaler", "jsonify"]) {
          await searchInput.fill(validQuery);
          try {
            await page.waitForFunction(
              () => {
                const txt =
                  document.getElementById("search-status")?.textContent ?? "";
                return /^Found \d+ matching page\(s\)\./.test(txt);
              },
              undefined,
              { timeout: 10000 },
            );
          } catch (err) {
            const st = await statusEl.textContent();
            const searchHtml = fs.readFileSync(
              path.join(synthDist, "search", "index.html"),
              "utf8",
            );
            const homeHtml = fs.readFileSync(
              path.join(synthDist, "index.html"),
              "utf8",
            );
            const snippet =
              searchHtml.match(/pagefindPath[^<\n]+/)?.[0] ?? "none";
            const homeHref = homeHtml.match(/href="[^"]+"/)?.[0] ?? "none";
            const envCheck = Object.entries(cleanBuildEnv({}))
              .filter(([k]) => /VITE|ASTRO|BASE|SITE|MODE|ROOT|DIR/i.test(k))
              .map(([k, v]) => `${k}=${v}`);
            throw new Error(
              `Search '${validQuery}' status='${st}', snippet=${snippet}, homeHref=${homeHref}, env=${JSON.stringify(envCheck)}, pageErrors=${JSON.stringify(pageErrors)}, serverErrors=${JSON.stringify(serverErrors)}`,
              { cause: err },
            );
          }
          expect(
            /^Found [1-9]\d* matching page\(s\)\./.test(
              (await statusEl.textContent()) ?? "",
            ),
          ).toBe(true);
          await page.waitForSelector("#search-results a", { timeout: 5000 });
          expect(
            await page.locator("#search-results a").count(),
          ).toBeGreaterThan(0);
          const titlesText = await page
            .locator("#search-results")
            .textContent();
          expect(titlesText).not.toContain("RESTRICTED_FACULTY_MARKER");
        }

        for (const restrictedQuery of [
          '"ZQVXWPLM991"',
          '"ZQVXWPLM994"',
          '"LOCAL REVIEW BUILD"',
        ]) {
          await searchInput.fill(restrictedQuery);
          try {
            await page.waitForFunction(
              () => {
                const txt =
                  document.getElementById("search-status")?.textContent ?? "";
                return /^Found 0 matching page\(s\)\./.test(txt);
              },
              undefined,
              { timeout: 10000 },
            );
          } catch (err) {
            await page.waitForTimeout(400);
            const htmlMatches = await page
              .locator("#search-results")
              .innerHTML();
            throw new Error(
              `Restricted query ${restrictedQuery} unexpectedly matched status='${await statusEl.textContent()}' matches=${htmlMatches}`,
              { cause: err },
            );
          }
          expect(await statusEl.textContent()).toContain(
            "Found 0 matching page(s).",
          );
          expect(await page.locator("#search-results a").count()).toBe(0);
        }
      } finally {
        await browser.close();
        await new Promise<void>((resolve) => server.close(() => resolve()));
      }

      // Scan every generated HTML, JS, Pagefind, and resource file for restricted faculty guide & mock key leaks
      const builtFiles = walkAllFiles(synthDist);
      for (const bf of builtFiles) {
        expect(path.basename(bf)).not.toBe(
          "FACULTY_ONLY_Mock_Exam_Answer_Keys.md",
        );
        for (const u of [1, 2, 3, 4]) {
          expect(path.basename(bf)).not.toBe(
            `Unit-${u}_Faculty_Teaching_Guide.md`,
          );
        }
        if (
          /\.(html|js|mjs|json|css|txt|md|pf_index|pf_meta|pf_fragment)$/i.test(
            bf,
          ) ||
          bf.includes("pagefind")
        ) {
          const buf = fs.readFileSync(bf);
          let raw = buf.toString("utf8");
          try {
            raw += "\n" + zlib.gunzipSync(buf).toString("utf8");
          } catch {
            // Not gzip-compressed
          }
          for (const u of [1, 2, 3, 4]) {
            expect(raw).not.toContain(
              `RESTRICTED_FACULTY_MARKER_B02_UNIT_${u}`,
            );
            expect(raw).not.toContain(`ZQVXWPLM99${u}`);
          }
        }
      }

      // Case 7: With Iris-fixture labs (L06, L08, L09, L11, L12) & iris fixture unapproved in production astro build, no HTML or JS bundle leaks IRIS-07 weights
      const mPath = path.join(
        tmpRepo,
        "docs",
        "RELEASE_APPROVAL_MANIFEST.json",
      );
      const m = JSON.parse(fs.readFileSync(mPath, "utf8"));
      const fixtureLabSet = new Set(["L06", "L08", "L09", "L11", "L12"]);
      m.resources.labs = m.resources.labs.map((l: Record<string, unknown>) =>
        fixtureLabSet.has(String(l.id))
          ? { ...l, status: "technically_verified", facultyApproved: false }
          : l,
      );
      m.resources.downloadableDatasets.parentApproved = false;
      fs.writeFileSync(mPath, JSON.stringify(m, null, 2), "utf8");

      const synthDistNoL06 = path.join(tmpRoot, "dist_no_l06");
      const synthPubNoL06 = path.join(tmpRoot, "pub_no_l06");
      syncPublicResources("production", {
        repoRoot: tmpRepo,
        publicResourcesDir: path.join(synthPubNoL06, "resources"),
      });
      const astroDirect = await runAsync("npx", ["astro", "build"], {
        cwd: WEBSITE_DIR,
        env: {
          ...process.env,
          BUILD_MODE: "production",
          CLOUDML_REPO_ROOT: tmpRepo,
          CLOUDML_PUBLIC_DIR: synthPubNoL06,
          CLOUDML_DIST_DIR: synthDistNoL06,
        },
      });
      expect(astroDirect.status).toBe(0);
      for (const bf of walkAllFiles(synthDistNoL06).filter((x) =>
        /\.(html|js)$/i.test(x),
      )) {
        const raw = fs.readFileSync(bf, "utf8");
        expect(raw).not.toContain("multinomial_softmax");
        expect(raw).not.toContain("Versicolor/Virginica boundary");
      }
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  }, 120000);
});

describe("D-02 / D-03 / D-04: version-bound hashes, 7 independent release gates, sanitized export & eBook safeguards", () => {
  it("enforces all 9 version-bound hash & register rules and tests all 7 release gates independently", () => {
    const tmpRoot = fs.mkdtempSync(
      path.join(os.tmpdir(), "cloudml-d02-gates-"),
    );
    try {
      const tmpRepo = path.join(tmpRoot, "repo");
      cloneAcademicDirsToTemp(tmpRepo);
      approveAllStudentFixtureMaterials(tmpRepo);

      const mPath = path.join(
        tmpRepo,
        "docs",
        "RELEASE_APPROVAL_MANIFEST.json",
      );

      // 1. Unchanged approved materials + cleared gates pass (even when facultyResources remain unapproved & restricted)
      const baseManifest = JSON.parse(fs.readFileSync(mPath, "utf8"));
      baseManifest.resources.facultyResources =
        baseManifest.resources.facultyResources.map(
          (fr: Record<string, unknown>) => ({
            ...fr,
            status: "technically_verified",
            facultyApproved: false,
            restrictedToReview: true,
          }),
        );
      fs.writeFileSync(mPath, JSON.stringify(baseManifest, null, 2), "utf8");
      expect(
        evaluateEligibility("production", { repoRoot: tmpRepo }).issues,
      ).toEqual([]);

      // Verify review-mode RC build does NOT require cleared gates or public authorization (no circular lock)
      const allBlockedGates = JSON.parse(fs.readFileSync(mPath, "utf8"));
      for (const gk of Object.keys(allBlockedGates.releaseGates)) {
        allBlockedGates.releaseGates[gk].cleared = false;
      }
      fs.writeFileSync(mPath, JSON.stringify(allBlockedGates, null, 2), "utf8");
      expect(
        evaluateEligibility("review", { repoRoot: tmpRepo }).issues,
      ).toEqual([]);

      // Independent 7-gate check: leaving ONLY 1 of 7 gates uncleared MUST block production
      const gateKeys = [
        "gate1_technicalCompletion",
        "gate2_dependencySecurity",
        "gate3_repositoryPublication",
        "gate4_facultyAcademicApproval",
        "gate5_backupAndRecovery",
        "gate6_githubPublicationAuth",
        "gate7_websiteDeploymentAuth",
      ];
      for (const targetGate of gateKeys) {
        const gm = JSON.parse(fs.readFileSync(mPath, "utf8"));
        for (const k of gateKeys) {
          gm.releaseGates[k].cleared = k !== targetGate;
        }
        fs.writeFileSync(mPath, JSON.stringify(gm, null, 2), "utf8");
        const resGate = evaluateEligibility("production", {
          repoRoot: tmpRepo,
        });
        expect(resGate.issues.some((i) => i.includes(targetGate))).toBe(true);
      }

      // Re-clear all 7 gates cleanly
      const resetGm = JSON.parse(fs.readFileSync(mPath, "utf8"));
      for (const k of gateKeys) resetGm.releaseGates[k].cleared = true;
      fs.writeFileSync(mPath, JSON.stringify(resetGm, null, 2), "utf8");

      // 4. Missing or invalid approvedContentSha256 blocks eligibility (test Lab L01, MCQ Bank, Capstone)
      const missingHashM = JSON.parse(fs.readFileSync(mPath, "utf8"));
      delete missingHashM.resources.labs[0].approvedContentSha256;
      missingHashM.resources.mcqBanks[0].approvedContentSha256 = "not-a-sha256";
      fs.writeFileSync(mPath, JSON.stringify(missingHashM, null, 2), "utf8");
      const missingHashRes = evaluateEligibility("production", {
        repoRoot: tmpRepo,
      });
      expect(
        missingHashRes.issues.some((i) => i.includes("Interactive Lab L01")),
      ).toBe(true);
      expect(
        missingHashRes.issues.some((i) => i.includes("unit-1-mcqs.json")),
      ).toBe(true);

      // Restore valid manifest before testing source-file tampering (rules 2, 5, 6, 7)
      fs.writeFileSync(mPath, JSON.stringify(resetGm, null, 2), "utf8");
      const u1Lesson = path.join(
        tmpRepo,
        "2_Lecture_Notes",
        "Unit-1",
        "1.1_Introduction_to_Cloud_Computing.md",
      );
      fs.appendFileSync(u1Lesson, "\n<!-- post-approval edit -->\n", "utf8");

      const u2PracFile = path.join(
        tmpRepo,
        "3_Projects_Presentations",
        "Practical_Programs",
        "Unit-2",
        "p11_train_classification_model.py",
      );
      fs.appendFileSync(u2PracFile, "\n# post-approval edit\n", "utf8");

      // 2. Modifying approved lesson & practical invalidates production eligibility
      const modEval = evaluateEligibility("production", { repoRoot: tmpRepo });
      expect(
        modEval.issues.some((i) =>
          i.includes("1.1_Introduction_to_Cloud_Computing.md modified"),
        ),
      ).toBe(true);
      expect(modEval.issues.some((i) => i.includes("Practical P11"))).toBe(
        true,
      );

      // 5. Regenerating the review register cannot silently renew modified resources
      const regen = buildFacultyReviewRegister(tmpRepo);
      fs.writeFileSync(
        path.join(tmpRepo, "docs", "FACULTY_REVIEW_REGISTER.json"),
        JSON.stringify(regen, null, 2),
        "utf8",
      );
      const l11Rec = regen.records.find(
        (r: { id: string }) => r.id === "lesson-1.1",
      );
      const p11Rec = regen.records.find((r: { id: string }) => r.id === "P11");
      expect(l11Rec).toBeDefined();
      expect(p11Rec).toBeDefined();
      expect(l11Rec!.facultyApproved).toBe(false);
      expect(l11Rec!.eligibleForProduction).toBe(false);
      expect(l11Rec!.academicStatus).toBe("revalidation_required");
      expect(l11Rec!.approvalStale).toBe(true);
      expect(p11Rec!.facultyApproved).toBe(false);
      expect(p11Rec!.academicStatus).toBe("revalidation_required");

      // 6. Changing an approved eBook constituent invalidates derived eBook eligibility
      const ebManifest = JSON.parse(
        fs.readFileSync(
          path.join(
            tmpRepo,
            "6_eBooks_ExtraResources",
            "Student_eBook",
            "ebook.manifest.json",
          ),
          "utf8",
        ),
      );
      const u1Book = ebManifest.artifacts.find(
        (a: { id: string }) => a.id === "student-ebook-unit-1",
      );
      expect(evaluateEbookConstituents(u1Book, tmpRepo).approved).toBe(false);

      // D-04: Even if a stale review PDF file exists inside dist/, syncPublicResources("production") MUST exclude it
      const stalePdfDir = path.join(
        tmpRepo,
        "6_eBooks_ExtraResources",
        "Student_eBook",
        "dist",
      );
      fs.mkdirSync(stalePdfDir, { recursive: true });
      fs.writeFileSync(
        path.join(stalePdfDir, u1Book.fileName),
        "%PDF-STALE",
        "utf8",
      );

      // 7. Changing approved practical constituent blocks its derived Unit-2 ZIP in syncPublicResources("production")
      const pubOut = path.join(tmpRoot, "prod_sync_out", "resources");
      const synced = syncPublicResources("production", {
        repoRoot: tmpRepo,
        publicResourcesDir: pubOut,
      });
      expect(synced.copied).not.toContain(
        "packages/unit-2-practicals-package.zip",
      );
      expect(synced.copied).not.toContain(
        "practicals/p11_train_classification_model.py",
      );
      expect(synced.copied).not.toContain(`ebooks/${u1Book.fileName}`);
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });

  it("D-03: validates an isolated allowlist sanitized public export with fresh Git history and zero private leaks", async () => {
    const tmpRoot = fs.mkdtempSync(
      path.join(os.tmpdir(), "cloudml-d03-export-"),
    );
    try {
      const exportRepo = path.join(tmpRoot, "public_candidate");
      cloneAcademicDirsToTemp(exportRepo);
      approveAllStudentFixtureMaterials(exportRepo);
      // Exclude restricted faculty files, raw syllabus PDF, and internal reports (explicit allowlist export)
      fs.rmSync(
        path.join(
          exportRepo,
          "5_QuestionBank",
          "Mock_Exams",
          "FACULTY_ONLY_Mock_Exam_Answer_Keys.md",
        ),
        { force: true },
      );
      for (const u of [1, 2, 3, 4]) {
        fs.rmSync(
          path.join(
            exportRepo,
            "6_eBooks_ExtraResources",
            `Unit-${u}_Faculty_Teaching_Guide.md`,
          ),
          { force: true },
        );
      }
      fs.rmSync(
        path.join(
          exportRepo,
          "1_Syllabus",
          "603 Big Data and Cloud-Based Machine Learning.pdf",
        ),
        { force: true },
      );
      fs.rmSync(
        path.join(
          exportRepo,
          "6_eBooks_ExtraResources",
          "Student_eBook",
          "dist",
        ),
        { recursive: true, force: true },
      );

      const exportManifestPath = path.join(
        exportRepo,
        "docs",
        "RELEASE_APPROVAL_MANIFEST.json",
      );
      const em = JSON.parse(fs.readFileSync(exportManifestPath, "utf8"));
      em.resources.facultyResources = [];
      fs.writeFileSync(exportManifestPath, JSON.stringify(em, null, 2), "utf8");

      // Fresh single-commit orphan Git history on isolated candidate
      execFileSync("git", ["init", "-b", "main"], { cwd: exportRepo });
      execFileSync("git", ["config", "user.email", "verify@example.invalid"], {
        cwd: exportRepo,
      });
      execFileSync("git", ["config", "user.name", "Verifier"], {
        cwd: exportRepo,
      });
      execFileSync("git", ["add", "."], { cwd: exportRepo });
      execFileSync(
        "git",
        ["commit", "-m", "chore: sanitized public export candidate"],
        {
          cwd: exportRepo,
        },
      );

      const gitHistoryFiles = execFileSync(
        "git",
        ["log", "--all", "--name-only", "--pretty=format:"],
        { cwd: exportRepo, encoding: "utf8" },
      );
      const commitCount = execFileSync("git", ["rev-list", "--count", "HEAD"], {
        cwd: exportRepo,
        encoding: "utf8",
      }).trim();
      expect(commitCount).toBe("1");
      expect(gitHistoryFiles).not.toContain(
        "FACULTY_ONLY_Mock_Exam_Answer_Keys",
      );
      expect(gitHistoryFiles).not.toContain("Faculty_Teaching_Guide");
      expect(gitHistoryFiles).not.toContain(
        "603 Big Data and Cloud-Based Machine Learning.pdf",
      );

      // Confirm sanitized candidate builds clean production website with zero private dependencies
      expect(
        evaluateEligibility("production", { repoRoot: exportRepo }).issues,
      ).toEqual([]);
      const exportPub = path.join(tmpRoot, "export_pub");
      const exportDist = path.join(tmpRoot, "export_dist");
      syncPublicResources("production", {
        repoRoot: exportRepo,
        publicResourcesDir: path.join(exportPub, "resources"),
      });
      const astroOut = await runAsync("npx", ["astro", "build"], {
        cwd: WEBSITE_DIR,
        env: cleanBuildEnv({
          BUILD_MODE: "production",
          CLOUDML_REPO_ROOT: exportRepo,
          CLOUDML_PUBLIC_DIR: exportPub,
          CLOUDML_DIST_DIR: exportDist,
        }),
      });
      expect(astroOut.status).toBe(0);
      const pfSite =
        process.platform === "win32" ? `"${exportDist}"` : exportDist;
      const pfOut = await runAsync("npx", ["pagefind", "--site", pfSite], {
        cwd: WEBSITE_DIR,
        env: cleanBuildEnv({}),
      });
      expect(pfOut.status).toBe(0);

      // Verify zero restricted objects in Git database or built static HTML/JS/Pagefind/ZIP outputs
      const gitObjects = execFileSync(
        "git",
        ["rev-list", "--objects", "--all"],
        {
          cwd: exportRepo,
          encoding: "utf8",
        },
      );
      expect(gitObjects).not.toContain("FACULTY_ONLY_Mock_Exam_Answer_Keys");
      expect(gitObjects).not.toContain("Faculty_Teaching_Guide");
      for (const bf of walkAllFiles(exportDist)) {
        if (/\.(html|js|mjs|json|css|txt|md)$/i.test(bf)) {
          const raw = fs.readFileSync(bf, "utf8");
          expect(raw).not.toContain("RESTRICTED_FACULTY_MARKER");
        }
      }
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  }, 120000);

  it("Section 11 & 15: decouples candidate validation from Gate 6/7 external auth and excludes /faculty/ route", async () => {
    const tmpRoot = fs.mkdtempSync(
      path.join(os.tmpdir(), "cloudml-sec15-candidate-"),
    );
    try {
      const tmpRepo = path.join(tmpRoot, "repo");
      cloneAcademicDirsToTemp(tmpRepo);
      approveAllStudentFixtureMaterials(tmpRepo);

      const mPath = path.join(
        tmpRepo,
        "docs",
        "RELEASE_APPROVAL_MANIFEST.json",
      );
      const gm = JSON.parse(fs.readFileSync(mPath, "utf8"));
      // Keep Gates 1-5 cleared while locking external GitHub (Gate 6) & Website Deployment (Gate 7)
      gm.releaseGates.gate6_githubPublicationAuth.cleared = false;
      gm.releaseGates.gate7_websiteDeploymentAuth.cleared = false;
      fs.writeFileSync(mPath, JSON.stringify(gm, null, 2), "utf8");

      // Candidate validation MUST succeed without requiring external Gate 6 or Gate 7
      expect(
        evaluateEligibility("candidate", { repoRoot: tmpRepo }).issues,
      ).toEqual([]);
      // While actual production MUST stay blocked when Gate 6 & Gate 7 are false
      const prodBlocked = evaluateEligibility("production", {
        repoRoot: tmpRepo,
      });
      expect(
        prodBlocked.issues.some((i) =>
          i.includes("gate6_githubPublicationAuth"),
        ),
      ).toBe(true);
      expect(
        prodBlocked.issues.some((i) =>
          i.includes("gate7_websiteDeploymentAuth"),
        ),
      ).toBe(true);

      // Gate 6 alone cannot authorize Gate 7 deployment, and Gate 7 alone cannot authorize Gate 6 GitHub push
      gm.releaseGates.gate6_githubPublicationAuth.cleared = true;
      gm.releaseGates.gate7_websiteDeploymentAuth.cleared = false;
      fs.writeFileSync(mPath, JSON.stringify(gm, null, 2), "utf8");
      const gate6Only = evaluateEligibility("production", {
        repoRoot: tmpRepo,
      });
      expect(
        gate6Only.issues.some((i) => i.includes("gate7_websiteDeploymentAuth")),
      ).toBe(true);

      gm.releaseGates.gate6_githubPublicationAuth.cleared = false;
      gm.releaseGates.gate7_websiteDeploymentAuth.cleared = true;
      fs.writeFileSync(mPath, JSON.stringify(gm, null, 2), "utf8");
      const gate7Only = evaluateEligibility("production", {
        repoRoot: tmpRepo,
      });
      expect(
        gate7Only.issues.some((i) => i.includes("gate6_githubPublicationAuth")),
      ).toBe(true);

      // Reset Gate 6 & 7 to false and execute full candidate build
      gm.releaseGates.gate6_githubPublicationAuth.cleared = false;
      gm.releaseGates.gate7_websiteDeploymentAuth.cleared = false;
      fs.writeFileSync(mPath, JSON.stringify(gm, null, 2), "utf8");

      const candDist = path.join(tmpRoot, "dist_candidate");
      const candPub = path.join(tmpRoot, "pub_candidate");
      fs.mkdirSync(candPub, { recursive: true });
      const candBuild = await runAsync(
        "node",
        ["scripts/build.mjs", "candidate"],
        {
          cwd: WEBSITE_DIR,
          env: cleanBuildEnv({
            CLOUDML_REPO_ROOT: tmpRepo,
            CLOUDML_PUBLIC_DIR: candPub,
            CLOUDML_DIST_DIR: candDist,
          }),
        },
      );
      expect(candBuild.status, `${candBuild.stdout}\n${candBuild.stderr}`).toBe(
        0,
      );
      expect(fs.existsSync(path.join(candDist, "faculty"))).toBe(false);
      const indexHtml = fs.readFileSync(
        path.join(candDist, "index.html"),
        "utf8",
      );
      expect(indexHtml).toContain("CANDIDATE VALIDATION ARTIFACT");
      expect(indexHtml).not.toContain("Faculty Review Centre");

      // Candidate staging artifact MUST fail check:dist when asserted under BUILD_MODE=production
      const crossCheck = await runAsync("node", ["scripts/check-dist.mjs"], {
        cwd: WEBSITE_DIR,
        env: cleanBuildEnv({
          BUILD_MODE: "production",
          CLOUDML_REPO_ROOT: tmpRepo,
          CLOUDML_DIST_DIR: candDist,
        }),
      });
      expect(crossCheck.status).toBe(1);

      // Candidate validation MUST fail if Gate 2/3/4/5 or academic approval is missing (no bypass)
      gm.releaseGates.gate2_dependencySecurity.cleared = false;
      fs.writeFileSync(mPath, JSON.stringify(gm, null, 2), "utf8");
      expect(
        evaluateEligibility("candidate", { repoRoot: tmpRepo }).issues.some(
          (i) => i.includes("gate2_dependencySecurity"),
        ),
      ).toBe(true);
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  }, 120000);
});
