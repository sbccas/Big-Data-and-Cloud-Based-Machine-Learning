import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { evaluateEligibility } from "./eligibility.mjs";
import { generateEbooks } from "./generate-ebook.mjs";
import { syncPublicResources } from "./sync-public-resources.mjs";

const mode = process.argv[2] ?? process.env.BUILD_MODE ?? "review";
if (!["review", "candidate", "production"].includes(mode)) {
  console.error(
    `Invalid build mode: ${mode}. Use 'review', 'candidate', or 'production'.`,
  );
  process.exit(1);
}

const defaultDistDir = mode === "candidate" ? "dist-candidate" : "dist";
const distDir = path.resolve(
  process.cwd(),
  process.env.CLOUDML_DIST_DIR ?? defaultDistDir,
);
console.log(`[build] Starting CloudML Lab build in '${mode}' mode...`);
const eligibility = evaluateEligibility(mode);

if (
  (mode === "production" || mode === "candidate") &&
  eligibility.issues.length > 0
) {
  // Prevent stale artifacts from ever being mistaken for candidate/production output
  fs.rmSync(distDir, {
    recursive: true,
    force: true,
  });
  console.error(`[build] ${mode} eligibility gate FAILED:`);
  for (const issue of eligibility.issues) {
    console.error(`  - ${issue}`);
  }
  process.exit(1);
}

const repoRoot = path.resolve(
  process.env.CLOUDML_REPO_ROOT ?? path.resolve(process.cwd(), ".."),
);
const fullEbookPath = path.join(
  repoRoot,
  "6_eBooks_ExtraResources",
  "Student_eBook",
  "dist",
  "CloudML_Lab_Subject_603_Student_eBook.pdf",
);
if (
  process.env.CLOUDML_GENERATE_EBOOK === "1" ||
  (mode === "review" && !fs.existsSync(fullEbookPath))
) {
  await generateEbooks(mode, { repoRoot });
}

const syncResult = syncPublicResources(mode);
console.log(
  `[build] Synced ${syncResult.copiedCount} downloadable resource(s) for '${mode}' mode.`,
);

if (process.env.CLOUDML_PUBLIC_DIR) {
  const defaultPublicDir = path.join(process.cwd(), "public");
  const customPublicDir = path.resolve(process.env.CLOUDML_PUBLIC_DIR);
  if (customPublicDir !== defaultPublicDir) {
    for (const staticRel of [
      "favicon.svg",
      "manifest.webmanifest",
      "icons",
      "share",
    ]) {
      const srcPath = path.join(defaultPublicDir, staticRel);
      const destPath = path.join(customPublicDir, staticRel);
      if (fs.existsSync(srcPath)) {
        fs.cpSync(srcPath, destPath, { recursive: true });
      }
    }
  }
}

const env = {
  ...process.env,
  BUILD_MODE: mode,
  CLOUDML_DIST_DIR: distDir,
};

function run(cmd, args) {
  const res = spawnSync(cmd, args, {
    stdio: "inherit",
    shell: process.platform === "win32",
    env,
  });
  if (res.status !== 0) {
    process.exit(res.status ?? 1);
  }
}

const pagefindSite = process.platform === "win32" ? `"${distDir}"` : distDir;
run("npx", ["astro", "build"]);
run("npx", ["pagefind", "--site", pagefindSite]);
run("node", ["scripts/check-dist.mjs"]);
console.log(`[build] '${mode}' build and verification completed successfully.`);
