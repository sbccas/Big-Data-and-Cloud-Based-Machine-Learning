import { Buffer } from "node:buffer";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { computeFilesSha256, computeSha256 } from "./eligibility.mjs";
import { evaluateEbookConstituents } from "./generate-ebook.mjs";

const HEX64_RE = /^[a-f0-9]{64}$/i;

function isHashApproved(actualSha256, approvedSha256) {
  return (
    typeof approvedSha256 === "string" &&
    HEX64_RE.test(approvedSha256) &&
    actualSha256 === approvedSha256.toLowerCase()
  );
}

function computeCrc32(buf) {
  if (typeof zlib.crc32 === "function") {
    return zlib.crc32(buf) >>> 0;
  }
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j += 1) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/** Build a deterministic standard ZIP buffer (store or deflate-raw with fixed DOS timestamp). */
export function buildDeterministicZip(entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  // Fixed DOS timestamp: 2026-01-01 00:00:00 -> reproducible archive bytes
  const dosTime = 0;
  const dosDate = ((2026 - 1980) << 9) | (1 << 5) | 1;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name.replace(/\\/g, "/"), "utf8");
    const rawBuf = Buffer.isBuffer(entry.data)
      ? entry.data
      : Buffer.from(entry.data, "utf8");
    const crc = computeCrc32(rawBuf);
    const compressed = zlib.deflateRawSync(rawBuf, { level: 9 });

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0, 6);
    localHeader.writeUInt16LE(8, 8); // deflate
    localHeader.writeUInt16LE(dosTime, 10);
    localHeader.writeUInt16LE(dosDate, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(rawBuf.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuf, compressed);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0, 8);
    centralHeader.writeUInt16LE(8, 10);
    centralHeader.writeUInt16LE(dosTime, 12);
    centralHeader.writeUInt16LE(dosDate, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(compressed.length, 20);
    centralHeader.writeUInt32LE(rawBuf.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + compressed.length;
  }

  const centralDirSize = centralParts.reduce((s, b) => s + b.length, 0);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDirSize, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, ...centralParts, eocd]);
}

export function syncPublicResources(
  mode = process.env.BUILD_MODE ?? "review",
  options = {},
) {
  const websiteDir = process.cwd();
  const repoRoot = path.resolve(
    options.repoRoot ??
      process.env.CLOUDML_REPO_ROOT ??
      path.resolve(websiteDir, ".."),
  );
  const publicResources = path.resolve(
    options.publicResourcesDir ??
      (process.env.CLOUDML_PUBLIC_DIR
        ? path.join(process.env.CLOUDML_PUBLIC_DIR, "resources")
        : path.join(websiteDir, "public", "resources")),
  );

  fs.rmSync(publicResources, { recursive: true, force: true });
  fs.mkdirSync(publicResources, { recursive: true });

  const manifestPath = path.join(
    repoRoot,
    "docs",
    "RELEASE_APPROVAL_MANIFEST.json",
  );
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  const res = manifest.resources;
  const copied = [];

  function copyFile(relSource, relDest) {
    const src = path.join(repoRoot, relSource);
    const dest = path.join(publicResources, relDest);
    if (!fs.existsSync(src)) {
      throw new Error(`Missing resource file for sync: ${relSource}`);
    }
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
    copied.push(relDest.replace(/\\/g, "/"));
  }

  function writeZip(relDest, entries) {
    const dest = path.join(publicResources, relDest);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, buildDeterministicZip(entries));
    copied.push(relDest.replace(/\\/g, "/"));
  }

  // 1. Sample datasets & verified model fixtures (protected in production)
  const datasetsApproved =
    res.downloadableDatasets.parentApproved === true &&
    isHashApproved(
      computeFilesSha256(repoRoot, res.downloadableDatasets.files),
      res.downloadableDatasets.approvedContentSha256,
    );
  if (mode === "review" || datasetsApproved) {
    for (const file of res.downloadableDatasets.files) {
      copyFile(file, path.join("datasets", path.basename(file)));
    }
  }

  // 2. Unit 1–4 Practicals & Standalone Downloadable ZIP Packages (Units 2, 3, 4)
  const unitPackageDatasets = {
    2: ["datasets/iris_new_samples.csv"],
    3: [
      "datasets/iris_batch_valid.csv",
      "datasets/iris_batch_with_errors.csv",
      "datasets/iris_cloud_batch_1000.csv",
      "datasets/iris_batch_expected_predictions.csv",
    ],
    4: [
      "datasets/iris_batch_valid.csv",
      "datasets/iris_api_sample_request.json",
      "datasets/iris_api_batch_request.json",
      "datasets/iris_api_expected_responses.json",
    ],
  };

  for (const pm of res.practicals.manifests) {
    const practicalManifest = JSON.parse(
      fs.readFileSync(path.join(repoRoot, pm.manifestPath), "utf8"),
    );
    for (const p of practicalManifest.practicals) {
      const approved =
        pm.parentApproved === true &&
        p.facultyApproved === true &&
        isHashApproved(
          computeSha256(path.join(repoRoot, p.filePath)),
          p.approvedContentSha256,
        );
      if (mode === "review" || approved) {
        copyFile(
          p.filePath,
          path.join("practicals", path.basename(p.filePath)),
        );
      }
    }

    const extraDatasets = unitPackageDatasets[pm.unit];
    if (extraDatasets && practicalManifest.practicals.length > 0) {
      const allApproved =
        pm.parentApproved === true &&
        practicalManifest.practicals.every(
          (p) =>
            p.facultyApproved === true &&
            isHashApproved(
              computeSha256(path.join(repoRoot, p.filePath)),
              p.approvedContentSha256,
            ),
        ) &&
        datasetsApproved;
      if (mode === "review" || allApproved) {
        const unitDir = `3_Projects_Presentations/Practical_Programs/Unit-${pm.unit}`;
        const zipFolder = `unit-${pm.unit}-practicals`;
        const zipEntries = [];
        for (const extraRel of [
          `${unitDir}/README.md`,
          `${unitDir}/requirements.txt`,
        ]) {
          const fullExtra = path.join(repoRoot, extraRel);
          if (fs.existsSync(fullExtra)) {
            zipEntries.push({
              name: `${zipFolder}/${path.basename(extraRel)}`,
              data: fs.readFileSync(fullExtra),
            });
          }
        }
        for (const dsRel of extraDatasets) {
          const dsPath = path.join(repoRoot, dsRel);
          if (fs.existsSync(dsPath)) {
            zipEntries.push({
              name: `${zipFolder}/datasets/${path.basename(dsRel)}`,
              data: fs.readFileSync(dsPath),
            });
          }
        }
        for (const p of practicalManifest.practicals) {
          zipEntries.push({
            name: `${zipFolder}/${path.basename(p.filePath)}`,
            data: fs.readFileSync(path.join(repoRoot, p.filePath)),
          });
        }
        writeZip(`packages/unit-${pm.unit}-practicals-package.zip`, zipEntries);
      }
    }
  }

  // 3. Unit 1–4 Notebooks
  const nbManifest = JSON.parse(
    fs.readFileSync(path.join(repoRoot, res.notebooks.manifestPath), "utf8"),
  );
  for (const nb of nbManifest.notebooks) {
    const approved =
      res.notebooks.parentApproved === true &&
      nb.facultyApproved === true &&
      isHashApproved(
        computeSha256(path.join(repoRoot, nb.filePath)),
        nb.approvedContentSha256,
      );
    if (mode === "review" || approved) {
      copyFile(nb.filePath, path.join("notebooks", path.basename(nb.filePath)));
    }
  }

  // 4. Student Markdown packs (Assignments, Question Banks, Revision Sheets)
  // Restricted facultyResources are NEVER copied to public/resources/.
  for (const a of res.assignments) {
    const approved =
      a.facultyApproved === true &&
      isHashApproved(
        computeSha256(path.join(repoRoot, a.path)),
        a.approvedContentSha256,
      );
    if (mode === "review" || approved) {
      copyFile(a.path, path.join("assessments", path.basename(a.path)));
    }
  }
  for (const q of res.questionBanks) {
    const approved =
      q.facultyApproved === true &&
      isHashApproved(
        computeSha256(path.join(repoRoot, q.path)),
        q.approvedContentSha256,
      );
    if (mode === "review" || approved) {
      copyFile(q.path, path.join("assessments", path.basename(q.path)));
    }
  }
  for (const m of res.mockExams ?? []) {
    const approved =
      m.facultyApproved === true &&
      isHashApproved(
        computeSha256(path.join(repoRoot, m.path)),
        m.approvedContentSha256,
      );
    if (mode === "review" || approved) {
      copyFile(m.path, path.join("assessments", path.basename(m.path)));
    }
  }
  for (const r of res.revisionResources) {
    const approved =
      r.facultyApproved === true &&
      isHashApproved(
        computeSha256(path.join(repoRoot, r.path)),
        r.approvedContentSha256,
      );
    if (mode === "review" || approved) {
      copyFile(r.path, path.join("revision", path.basename(r.path)));
    }
  }

  // 5. Mini Projects 1-3 downloadable package files & complete ZIP archives
  for (const mp of res.miniProjects ?? []) {
    const approved =
      mp.facultyApproved === true &&
      mp.status === "faculty_approved" &&
      isHashApproved(
        computeFilesSha256(repoRoot, mp.files),
        mp.approvedContentSha256,
      );
    if (mode === "review" || approved) {
      const zipEntries = [];
      for (const file of mp.files) {
        const relInBase = path.relative(mp.baseDir, file).replace(/\\/g, "/");
        copyFile(
          file,
          path.join("mini-projects", mp.id.toLowerCase(), relInBase),
        );
        zipEntries.push({
          name: `${path.basename(mp.baseDir)}/${relInBase}`,
          data: fs.readFileSync(path.join(repoRoot, file)),
        });
      }
      const zipName = mp.packageZipName ?? `${mp.id.toLowerCase()}-package.zip`;
      writeZip(`packages/${zipName}`, zipEntries);
    }
  }

  // 6. Flagship Capstone downloadable files & complete ZIP archive
  const cap = res.capstone;
  if (cap) {
    const capApproved =
      cap.facultyApproved === true &&
      cap.status === "faculty_approved" &&
      isHashApproved(
        computeFilesSha256(repoRoot, cap.files),
        cap.approvedContentSha256,
      );
    if (mode === "review" || capApproved) {
      const zipEntries = [];
      for (const file of cap.files) {
        const relInBase = path.relative(cap.baseDir, file).replace(/\\/g, "/");
        copyFile(file, path.join("capstone", relInBase));
        zipEntries.push({
          name: `${path.basename(cap.baseDir)}/${relInBase}`,
          data: fs.readFileSync(path.join(repoRoot, file)),
        });
      }
      const capZip =
        cap.packageZipName ?? "capstone-cloud-ml-service-package.zip";
      writeZip(`packages/${capZip}`, zipEntries);
    }
  }

  // 7. Student eBook PDFs (inherited constituent approval gating)
  const ebookManifestPath = path.join(
    repoRoot,
    "6_eBooks_ExtraResources",
    "Student_eBook",
    "ebook.manifest.json",
  );
  const ebookDistDir = path.join(
    repoRoot,
    "6_eBooks_ExtraResources",
    "Student_eBook",
    "dist",
  );
  if (fs.existsSync(ebookManifestPath)) {
    const ebookManifest = JSON.parse(
      fs.readFileSync(ebookManifestPath, "utf8"),
    );
    for (const art of ebookManifest.artifacts ?? []) {
      const constituent = evaluateEbookConstituents(art, repoRoot);
      const srcPdf = path.join(ebookDistDir, art.fileName);
      if (
        fs.existsSync(srcPdf) &&
        (mode === "review" || constituent.approved)
      ) {
        copyFile(
          path.join(
            "6_eBooks_ExtraResources",
            "Student_eBook",
            "dist",
            art.fileName,
          ),
          path.join("ebooks", art.fileName),
        );
      }
    }
  }

  return { mode, copiedCount: copied.length, copied };
}

if (
  process.argv[1] &&
  import.meta.url.endsWith(path.basename(process.argv[1]))
) {
  const mode = process.argv[2] ?? process.env.BUILD_MODE ?? "review";
  const result = syncPublicResources(mode);
  console.log(
    `[sync-resources] Synced ${result.copiedCount} file(s) for '${mode}' mode.`,
  );
}
