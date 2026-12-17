import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { Buffer } from "node:buffer";
import matter from "gray-matter";
import { marked } from "marked";
import { chromium } from "@playwright/test";

const HEX64_RE = /^[a-f0-9]{64}$/i;

function computeFileSha256(filePath) {
  return crypto
    .createHash("sha256")
    .update(fs.readFileSync(filePath))
    .digest("hex");
}

function computeMultiFilesSha256(repoRoot, relPaths) {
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

function hasValidApprovedSha(actualSha256, approvedSha256) {
  return (
    typeof approvedSha256 === "string" &&
    HEX64_RE.test(approvedSha256) &&
    actualSha256 === approvedSha256.toLowerCase()
  );
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function evaluateEbookConstituents(artifact, repoRoot) {
  const manifestPath = path.join(
    repoRoot,
    "docs",
    "RELEASE_APPROVAL_MANIFEST.json",
  );
  if (!fs.existsSync(manifestPath)) {
    return {
      approved: false,
      blockingReasons: ["Missing RELEASE_APPROVAL_MANIFEST.json"],
    };
  }
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  const res = manifest.resources;
  const req = artifact.inheritsApprovalFrom ?? {};
  const reasons = [];

  const lessonMap = new Map(res.lessons.map((l) => [l.id, l]));
  for (const lessonId of req.lessons ?? []) {
    const entry = lessonMap.get(lessonId);
    if (!entry) {
      reasons.push(`Lesson ${lessonId} missing from release manifest`);
      continue;
    }
    const lessonFull = path.join(repoRoot, entry.path);
    const raw = fs.readFileSync(lessonFull, "utf8");
    const fm = matter(raw).data ?? {};
    if (!(
      entry.facultyApproved === true &&
      fm.facultyApproved === true &&
      fm.status === "faculty_approved" &&
      hasValidApprovedSha(
        computeFileSha256(lessonFull),
        entry.approvedContentSha256,
      )
    )) {
      reasons.push(`Lesson ${lessonId} is not faculty_approved or hash-valid`);
    }
  }

  for (const unitNum of req.practicalsUnits ?? []) {
    const pmMeta = res.practicals.manifests.find((m) => m.unit === unitNum);
    if (!pmMeta || pmMeta.parentApproved !== true) {
      reasons.push(`Unit ${unitNum} practicals parentApproved is false`);
      continue;
    }
    const pm = JSON.parse(
      fs.readFileSync(path.join(repoRoot, pmMeta.manifestPath), "utf8"),
    );
    if (
      !pm.practicals.every(
        (p) =>
          p.facultyApproved === true &&
          hasValidApprovedSha(
            computeFileSha256(path.join(repoRoot, p.filePath)),
            p.approvedContentSha256,
          ),
      )
    ) {
      reasons.push(
        `Not all Unit ${unitNum} practicals are facultyApproved and hash-valid`,
      );
    }
  }

  if (req.notebooksRequired) {
    if (res.notebooks.parentApproved !== true) {
      reasons.push("Notebooks parentApproved is false");
    } else {
      const nbManifest = JSON.parse(
        fs.readFileSync(
          path.join(repoRoot, res.notebooks.manifestPath),
          "utf8",
        ),
      );
      const targetUnits = new Set(artifact.units ?? [1, 2, 3, 4]);
      const matchingNbs = nbManifest.notebooks.filter((n) =>
        targetUnits.has(n.unit),
      );
      if (
        !matchingNbs.every(
          (n) =>
            n.facultyApproved === true &&
            hasValidApprovedSha(
              computeFileSha256(path.join(repoRoot, n.filePath)),
              n.approvedContentSha256,
            ),
        )
      ) {
        reasons.push(
          "Constituent notebooks are not facultyApproved and hash-valid",
        );
      }
    }
  }

  if (req.labsRequired) {
    const unapprovedLabs = res.labs.filter(
      (l) =>
        !(
          l.facultyApproved === true &&
          l.status === "faculty_approved" &&
          hasValidApprovedSha(
            computeFileSha256(path.join(repoRoot, l.path)),
            l.approvedContentSha256,
          )
        ),
    );
    if (unapprovedLabs.length > 0) {
      reasons.push(
        `Interactive labs unapproved or stale (${unapprovedLabs.length})`,
      );
    }
  }

  const revMap = new Map(res.revisionResources.map((r) => [r.id, r]));
  for (const revId of req.revisionIds ?? []) {
    const rEntry = revMap.get(revId);
    if (!(
      rEntry?.facultyApproved === true &&
      rEntry?.status === "faculty_approved" &&
      hasValidApprovedSha(
        computeFileSha256(path.join(repoRoot, rEntry.path)),
        rEntry.approvedContentSha256,
      )
    )) {
      reasons.push(
        `Revision sheet ${revId} is not faculty_approved or hash-valid`,
      );
    }
  }

  const mpMap = new Map((res.miniProjects ?? []).map((m) => [m.id, m]));
  for (const mpId of req.miniProjects ?? []) {
    const mpEntry = mpMap.get(mpId);
    if (!(
      mpEntry?.facultyApproved === true &&
      mpEntry?.status === "faculty_approved" &&
      hasValidApprovedSha(
        computeMultiFilesSha256(repoRoot, mpEntry.files),
        mpEntry.approvedContentSha256,
      )
    )) {
      reasons.push(
        `Mini Project ${mpId} is not faculty_approved or hash-valid`,
      );
    }
  }

  if (req.capstoneRequired) {
    const cap = res.capstone;
    if (!(
      cap?.facultyApproved === true &&
      cap?.status === "faculty_approved" &&
      hasValidApprovedSha(
        computeMultiFilesSha256(repoRoot, cap.files),
        cap.approvedContentSha256,
      )
    )) {
      reasons.push(
        "Flagship Capstone CAP01 is not faculty_approved or hash-valid",
      );
    }
  }

  return { approved: reasons.length === 0, blockingReasons: reasons };
}

function decodeHtmlEntities(str) {
  return String(str)
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

function normalizeMathForPdf(mdBody) {
  const formatTex = (expr) =>
    expr
      .replace(
        /\\frac\{((?:[^{}]|\{[^{}]*\})+)\}\{((?:[^{}]|\{[^{}]*\})+)\}/g,
        "($1) / ($2)",
      )
      .replace(/\\sum_\{([^}]+)\}\^\{([^}]+)\}/g, "Σ[$1 → $2]")
      .replace(/\\sum_\{([^}]+)\}\^([A-Za-z0-9]+)/g, "Σ[$1 → $2]")
      .replace(/\\sum/g, "Σ")
      .replace(/\\lceil\s*/g, "⌈")
      .replace(/\s*\\rceil/g, "⌉")
      .replace(/\\mu/g, "μ")
      .replace(/\\sigma/g, "σ")
      .replace(/\\dots/g, "...")
      .replace(/\\approx/g, "≈")
      .replace(/\\le/g, "≤")
      .replace(/\\ge/g, "≥")
      .replace(/\\times/g, "×")
      .replace(/\\min/g, "min")
      .replace(/\\max/g, "max")
      .replace(/\\_\{([^}]+)\}/g, "<sub>$1</sub>")
      .replace(/_\{([^}]+)\}/g, "<sub>$1</sub>")
      .replace(/_([A-Za-z0-9]+)/g, "<sub>$1</sub>")
      .replace(/\^\{([^}]+)\}/g, "<sup>$1</sup>")
      .replace(/\^([A-Za-z0-9]+)/g, "<sup>$1</sup>")
      .replace(/\\sqrt\{([^}]+)\}/g, "√($1)")
      .trim();

  // Protect fenced code blocks from math replacement
  const codeBlocks = [];
  let text = mdBody.replace(/```[\s\S]*?```/g, (block) => {
    codeBlocks.push(block);
    return `__CODE_BLOCK_${codeBlocks.length - 1}__`;
  });

  text = text.replace(/\$\$([\s\S]*?)\$\$/g, (_m, inner) => {
    return `\n<div class="callout" style="text-align:center;font-family:var(--font-mono);font-weight:600;">${formatTex(inner)}</div>\n`;
  });
  text = text.replace(/(?<!\\)\$([^$\n]+?)\$/g, (_m, inner) => {
    if (!/[\\_{}^=]/.test(inner) && !/^[A-Za-z0-9,]{1,8}$/.test(inner.trim())) {
      return `$${inner}$`;
    }
    return `<span style="font-family:var(--font-mono);">${formatTex(inner)}</span>`;
  });

  return text.replace(
    /__CODE_BLOCK_(\d+)__/g,
    (_m, idx) => codeBlocks[Number(idx)],
  );
}

function renderMarkdownWithMermaid(mdBody) {
  const prepared = normalizeMathForPdf(mdBody);
  const html = marked.parse(prepared, { async: false, gfm: true });
  return String(html).replace(
    /<pre><code class="language-mermaid">([\s\S]*?)<\/code><\/pre>/g,
    (_m, code) => {
      const decoded = decodeHtmlEntities(code).trim();
      const b64 = Buffer.from(decoded, "utf8").toString("base64");
      return `<div class="diagram-box"><div class="mermaid-diagram" data-mermaid-b64="${b64}"><pre class="mermaid-fallback">${escapeHtml(decoded)}</pre></div></div>`;
    },
  );
}

function buildLearningRoadmapSvg() {
  const stages = [
    ["Unit 1", "Cloud & Storage", "drive.mount, CSV/JSON"],
    ["Unit 2", "Deployment & Saving", "Pickle, Joblib, predict()"],
    ["Unit 3", "Cloud Batch ML", "StandardScaler, chunksize"],
    ["Unit 4", "Flask API & App", "Flask, jsonify, Requests"],
  ];
  const boxes = stages
    .map(([u, t, sub], i) => {
      const x = 10 + i * 185;
      const arrow =
        i < 3
          ? `<line x1="${x + 170}" y1="45" x2="${x + 184}" y2="45" stroke="#0369a1" stroke-width="2.5" marker-end="url(#arrow)" />`
          : "";
      return `
        <g>
          <rect x="${x}" y="12" width="168" height="66" rx="8" fill="#e0f2fe" stroke="#0369a1" stroke-width="1.5" />
          <text x="${x + 84}" y="30" text-anchor="middle" font-size="10" font-weight="700" fill="#0369a1">${escapeHtml(u)}</text>
          <text x="${x + 84}" y="46" text-anchor="middle" font-size="11" font-weight="700" fill="#0f172a">${escapeHtml(t)}</text>
          <text x="${x + 84}" y="62" text-anchor="middle" font-size="9" fill="#334155">${escapeHtml(sub)}</text>
        </g>
        ${arrow}
      `;
    })
    .join("");
  return `<div class="diagram-box"><svg viewBox="0 0 755 92" width="100%" height="92" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Subject 603 Four-Unit Learning Progression"><defs><marker id="arrow" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="#0369a1" /></marker></defs>${boxes}</svg></div>`;
}

function buildArtifactHtml(artifact, ebookManifest, context) {
  const { repoRoot, syllabus, glossary, labsMeta, isApproved } = context;
  const css = fs.readFileSync(
    path.join(
      repoRoot,
      "6_eBooks_ExtraResources",
      "Student_eBook",
      "styles",
      "ebook.css",
    ),
    "utf8",
  );
  const watermark = isApproved
    ? ebookManifest.approvedWatermark
    : ebookManifest.reviewWatermark;
  const targetUnits = new Set(artifact.units ?? [1, 2, 3, 4]);
  const releaseManifest = JSON.parse(
    fs.readFileSync(
      path.join(repoRoot, "docs", "RELEASE_APPROVAL_MANIFEST.json"),
      "utf8",
    ),
  );

  const tocItems = [];
  const bodyChunks = [];

  // Front Matter: Preface, COs & Official Syllabus
  tocItems.push({
    id: "sec-preface",
    label: "Front Matter: Preface, Course Outcomes & Syllabus",
  });
  const selectedUnitsMeta = syllabus.units.filter((u) =>
    targetUnits.has(u.unitNumber),
  );
  const coRows = syllabus.courseOutcomes
    .map(
      (co) =>
        `<tr><td><strong>${escapeHtml(co.id)}</strong></td><td>${escapeHtml(co.statement)}</td><td>${escapeHtml(co.cognitiveLevel)}</td><td>${escapeHtml(co.psoMapping.join(", "))}</td></tr>`,
    )
    .join("");

  const syllabusRows = selectedUnitsMeta
    .flatMap((u) =>
      u.topicGroups.map(
        (tg) =>
          `<tr><td><strong>${escapeHtml(tg.id)}</strong> (Unit ${u.unitNumber})</td><td>${escapeHtml(tg.title)}</td><td>${tg.subtopics.map((s) => `<code>${escapeHtml(s.id)}</code> ${escapeHtml(s.title)}`).join("<br/>")}</td></tr>`,
      ),
    )
    .join("");

  bodyChunks.push(`
    <section id="sec-preface">
      <h1>1. Preface, Course Outcomes &amp; Official Syllabus Scope</h1>
      <p>Prepared for <strong>${escapeHtml(ebookManifest.university)}</strong> (${escapeHtml(ebookManifest.institution)}), Subject <strong>603 — Big Data and Cloud-Based Machine Learning</strong>. Official syllabus topics, numbering, course outcomes, and reference books follow the authoritative university curriculum verbatim. All practical programs, exercises, notebooks, and labs are <em>supplementary project-authored study material</em>.</p>
      ${buildLearningRoadmapSvg()}
      <h2>Official Course Outcomes</h2>
      <table><thead><tr><th style="width:10%">CO</th><th>Statement</th><th style="width:16%">Level</th><th style="width:18%">PSO Mapping</th></tr></thead><tbody>${coRows}</tbody></table>
      <h2>Authoritative Unit &amp; Subtopic Scope (Included Units)</h2>
      <table><thead><tr><th style="width:18%">Topic Group</th><th style="width:26%">Official Title</th><th>Subtopics Included</th></tr></thead><tbody>${syllabusRows}</tbody></table>
    </section>
  `);

  // Lessons
  if ((artifact.inheritsApprovalFrom?.lessons?.length ?? 0) > 0) {
    const unitNumbers = [...targetUnits].sort((a, b) => a - b);
    for (const uNum of unitNumbers) {
      const unitObj = syllabus.units.find((u) => u.unitNumber === uNum);
      const unitLessons = releaseManifest.resources.lessons
        .filter((l) => l.id.startsWith(`${uNum}.`))
        .sort((a, b) => a.id.localeCompare(b.id));

      tocItems.push({
        id: `sec-unit-${uNum}`,
        label: `Unit ${uNum}: ${unitObj?.officialHeading ?? `Unit ${uNum}`}`,
      });
      bodyChunks.push(`
        <section id="sec-unit-${uNum}" class="section-break">
          <h1>${escapeHtml(unitObj?.officialHeading ?? `Unit ${uNum}`)}</h1>
      `);

      for (const le of unitLessons) {
        const mdRaw = fs.readFileSync(path.join(repoRoot, le.path), "utf8");
        const parsed = matter(mdRaw);
        const fm = parsed.data ?? {};
        const anchor = `lesson-${String(fm.id).replace(/\./g, "-")}`;
        tocItems.push({
          id: anchor,
          label: `  Lesson ${fm.id} — ${fm.title}`,
        });
        bodyChunks.push(`
          <article id="${anchor}" class="section-break">
            <div class="lesson-header">
              <h2 style="margin-top:0;">Lesson ${escapeHtml(fm.id)} — ${escapeHtml(fm.title)}</h2>
              <div>
                <span class="pill">Syllabus ${(fm.subtopics ?? []).map(escapeHtml).join(", ")}</span>
                <span class="pill">${(fm.courseOutcomes ?? []).map(escapeHtml).join(", ")}</span>
                <span class="pill">Est. ${escapeHtml(fm.estimatedMinutes ?? 45)} min</span>
                <span class="pill">Status: ${escapeHtml(fm.status)} (Supplementary Study Material)</span>
              </div>
            </div>
            ${renderMarkdownWithMermaid(parsed.content)}
          </article>
        `);
      }
      bodyChunks.push(`</section>`);
    }
  }

  // Practicals, Notebooks, Interactive Labs & Projects Overview
  if (artifact.includesPracticalsOverview) {
    tocItems.push({
      id: "sec-practicals",
      label:
        "Supplementary Practical Programs, Notebooks, Interactive Labs & Projects",
    });
    const pracRows = [];
    for (const uNum of [...targetUnits].sort((a, b) => a - b)) {
      const pManifest = JSON.parse(
        fs.readFileSync(
          path.join(
            repoRoot,
            "3_Projects_Presentations",
            "Practical_Programs",
            `Unit-${uNum}`,
            "manifest.json",
          ),
          "utf8",
        ),
      );
      for (const p of pManifest.practicals) {
        pracRows.push(
          `<tr><td><strong>${escapeHtml(p.id)}</strong> (U${uNum})</td><td>${escapeHtml(p.title)}</td><td><code>${escapeHtml(p.subtopics.join(", "))}</code></td><td><code>${escapeHtml(p.filePath)}</code></td></tr>`,
        );
      }
    }

    const nbManifest = JSON.parse(
      fs.readFileSync(
        path.join(repoRoot, "notebooks", "manifest.json"),
        "utf8",
      ),
    );
    const nbRows = nbManifest.notebooks
      .filter((n) => targetUnits.has(n.unit))
      .map(
        (n) =>
          `<tr><td><strong>${escapeHtml(n.id)}</strong> (U${n.unit})</td><td>${escapeHtml(n.title)}</td><td><code>${escapeHtml(n.filePath)}</code></td></tr>`,
      )
      .join("");

    const filteredLabs = labsMeta.filter((l) => targetUnits.has(l.unit));
    const labRows = filteredLabs
      .map(
        (l) =>
          `<tr><td><strong>${escapeHtml(l.id)}</strong> (U${l.unit})</td><td>${escapeHtml(l.title)}</td><td>${escapeHtml(l.summary ?? "")}</td></tr>`,
      )
      .join("");

    const mps = (releaseManifest.resources.miniProjects ?? []).filter((m) =>
      targetUnits.has(m.unit),
    );
    const mpList = mps
      .map(
        (m) =>
          `<li><strong>${escapeHtml(m.id)} (Unit ${m.unit}):</strong> ${escapeHtml(m.title)} — Source folder: <code>${escapeHtml(m.baseDir)}</code></li>`,
      )
      .join("");

    const includeCap = targetUnits.has(4);
    const capBlock = includeCap
      ? `<li><strong>Capstone Project (${escapeHtml(releaseManifest.resources.capstone.id)}):</strong> ${escapeHtml(releaseManifest.resources.capstone.title)} — Source folder: <code>${escapeHtml(releaseManifest.resources.capstone.baseDir)}</code> (runs locally via <code>python api_server.py</code>).</li>`
      : "";

    bodyChunks.push(`
      <section id="sec-practicals" class="section-break">
        <h1>2. Practicals, Notebooks, Interactive Labs &amp; Projects (Supplementary)</h1>
        <div class="notice-box"><strong>Important Note:</strong> All practical programs, Jupyter/Colab notebooks, mini projects, and the capstone are supplementary project-authored exercises. Execute Flask APIs locally via Python; static eBooks and GitHub Pages do not run live Python servers.</div>
        <h2>Solved Python Practical Programs</h2>
        <table><thead><tr><th style="width:12%">ID</th><th style="width:32%">Title</th><th style="width:14%">Subtopics</th><th>Repository Source File</th></tr></thead><tbody>${pracRows.join("")}</tbody></table>
        <h2>Jupyter / Google Colab Notebooks</h2>
        <table><thead><tr><th style="width:12%">ID</th><th style="width:42%">Notebook Title</th><th>Repository Path</th></tr></thead><tbody>${nbRows}</tbody></table>
        <h2>Interactive Browser Laboratories</h2>
        <table><thead><tr><th style="width:12%">Lab ID</th><th style="width:32%">Title</th><th>Focus</th></tr></thead><tbody>${labRows}</tbody></table>
        ${mpList || capBlock ? `<h2>Applied Mini Projects &amp; Flagship Capstone</h2><ul>${mpList}${capBlock}</ul>` : ""}
      </section>
    `);
  }

  // Quick Revision, Glossary & Official References
  if (artifact.includesRevisionAndGlossary) {
    tocItems.push({
      id: "sec-revision",
      label: "Unit-Wise Quick Revision Sheets, Glossary & Reference Books",
    });
    const revHtml = [...targetUnits]
      .sort((a, b) => a - b)
      .map((uNum) => {
        const revPath = path.join(
          repoRoot,
          "5_QuestionBank",
          `Unit-${uNum}_Quick_Revision_Sheet.md`,
        );
        const revMd = fs.existsSync(revPath)
          ? fs.readFileSync(revPath, "utf8")
          : "";
        return `<h2>Unit ${uNum} Quick Revision Sheet</h2>${renderMarkdownWithMermaid(revMd)}`;
      })
      .join("");

    const gRows = glossary
      .filter((g) => targetUnits.has(g.unit))
      .map(
        (g) =>
          `<tr><td><strong>${escapeHtml(g.term)}</strong> (U${g.unit} · ${escapeHtml(g.subtopicId)})</td><td>${escapeHtml(g.definition)}</td></tr>`,
      )
      .join("");

    const refList = (syllabus.referenceBooks ?? [])
      .map(
        (r, i) =>
          `<li><strong>[${i + 1}]</strong> ${escapeHtml(r.citation ?? r.title ?? JSON.stringify(r))}</li>`,
      )
      .join("");

    bodyChunks.push(`
      <section id="sec-revision" class="section-break">
        <h1>3. Quick Revision Sheets, Technical Glossary &amp; References</h1>
        ${revHtml}
        <h2>Key Subject 603 Glossary Terms</h2>
        <table><thead><tr><th style="width:30%">Term</th><th>Definition</th></tr></thead><tbody>${gRows}</tbody></table>
        <h2>Authoritative Syllabus Reference Books</h2>
        <ul>${refList}</ul>
      </section>
    `);
  }

  const tocHtml = `
    <section id="sec-toc" class="section-break">
      <h1>Table of Contents</h1>
      <ul class="toc-list">
        ${tocItems.map((item) => `<li><a href="#${escapeHtml(item.id)}">${escapeHtml(item.label)}</a></li>`).join("")}
      </ul>
      <div class="notice-box">
        <strong>How to Use This Guide:</strong> Read each canonical lesson, inspect diagrams and Python code traces, practice interactively in CloudML Lab's 12 browser laboratories, verify programs locally from standalone packages, and test recall using the Examination Preparation Centre. Browser progress is local self-study data only.
      </div>
    </section>
  `;

  const statusBadgeClass = isApproved ? "cover-badge approved" : "cover-badge";
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>${escapeHtml(artifact.title)}</title>
    <style>${css}</style>
  </head>
  <body>
    <div class="cover-page">
      <div>
        <span class="${statusBadgeClass}">${escapeHtml(watermark)}</span>
        <h1 class="cover-title">${escapeHtml(artifact.title)}</h1>
        <p class="cover-subtitle">${escapeHtml(ebookManifest.subtitle)}</p>
      </div>
      <div class="meta-card">
        <p><strong>University:</strong> ${escapeHtml(ebookManifest.university)}</p>
        <p><strong>Institution:</strong> ${escapeHtml(ebookManifest.institution)}</p>
        <p><strong>Academic Year:</strong> ${escapeHtml(ebookManifest.academicYear)} · <strong>Credits:</strong> 4 (NCrF Level 5.5)</p>
        <p><strong>Theory Code:</strong> ${escapeHtml(ebookManifest.theoryCode)} · <strong>Practical Code:</strong> ${escapeHtml(ebookManifest.practicalCode)}</p>
        <p><strong>Faculty Reviewer &amp; Owner:</strong> ${escapeHtml(ebookManifest.facultyAuthor)}</p>
        <p><strong>Edition Version:</strong> ${escapeHtml(ebookManifest.version)} (Generated from Canonical Markdown &amp; Syllabus JSON)</p>
      </div>
    </div>
    ${tocHtml}
    ${bodyChunks.join("\n")}
  </body>
</html>`;
}

export async function generateEbooks(mode = "review", options = {}) {
  const websiteDir = options.websiteDir ?? process.cwd();
  const repoRoot = path.resolve(
    options.repoRoot ??
      process.env.CLOUDML_REPO_ROOT ??
      path.resolve(websiteDir, ".."),
  );
  const ebookDir = path.join(
    repoRoot,
    "6_eBooks_ExtraResources",
    "Student_eBook",
  );
  const manifest = JSON.parse(
    fs.readFileSync(path.join(ebookDir, "ebook.manifest.json"), "utf8"),
  );
  const outDir = path.resolve(options.outDir ?? path.join(ebookDir, "dist"));
  fs.mkdirSync(outDir, { recursive: true });

  const syllabus = JSON.parse(
    fs.readFileSync(path.join(repoRoot, "1_Syllabus", "syllabus.json"), "utf8"),
  );
  const glossaryPath = path.join(websiteDir, "src", "data", "glossary.json");
  const glossary = fs.existsSync(glossaryPath)
    ? JSON.parse(fs.readFileSync(glossaryPath, "utf8"))
    : [];
  const labsRegistryPath = path.join(websiteDir, "src", "data", "labs.ts");
  const labsMeta = extractLabsSummary(labsRegistryPath);

  const mermaidScriptPath = path.join(
    websiteDir,
    "node_modules",
    "mermaid",
    "dist",
    "mermaid.min.js",
  );
  const mermaidScript = fs.existsSync(mermaidScriptPath)
    ? fs.readFileSync(mermaidScriptPath, "utf8")
    : "";

  const generated = [];
  const skippedUnapproved = [];
  const browser = await chromium.launch();

  try {
    const page = await browser.newPage();
    for (const artifact of manifest.artifacts) {
      const approval = evaluateEbookConstituents(artifact, repoRoot);
      if (
        (mode === "production" || mode === "candidate") &&
        !approval.approved
      ) {
        skippedUnapproved.push({
          id: artifact.id,
          fileName: artifact.fileName,
          reasons: approval.blockingReasons,
        });
        continue;
      }

      const html = buildArtifactHtml(artifact, manifest, {
        repoRoot,
        websiteDir,
        syllabus,
        glossary,
        labsMeta,
        isApproved: approval.approved,
      });

      await page.setContent(html, { waitUntil: "load" });
      if (mermaidScript) {
        await page.addScriptTag({ content: mermaidScript });
        const failedDiagrams = await page.evaluate(async () => {
          const m = window.mermaid;
          if (!m) return ["window.mermaid missing"];
          m.initialize({
            startOnLoad: false,
            theme: "default",
            securityLevel: "strict",
            suppressErrorRendering: true,
          });
          const failures = [];
          const nodes = [...document.querySelectorAll("[data-mermaid-b64]")];
          for (let i = 0; i < nodes.length; i += 1) {
            const b64 = nodes[i].getAttribute("data-mermaid-b64") || "";
            const bin = window.atob(b64);
            const bytes = Uint8Array.from(bin, (ch) => ch.charCodeAt(0));
            const src = new window.TextDecoder("utf-8").decode(bytes);
            try {
              const { svg } = await m.render(`ebook-mmd-${i}`, src);
              const holder = document.createElement("div");
              holder.innerHTML = svg;
              nodes[i].replaceChildren(holder);
            } catch (err) {
              failures.push(
                `diagram-${i}: ${err instanceof Error ? err.message : String(err)} :: ${src.slice(0, 80)}`,
              );
              const stray = document.getElementById(`debook-mmd-${i}`);
              if (stray) stray.remove();
            }
          }
          for (const el of document.querySelectorAll(
            'body > svg[id^="d"], body > div[id^="d"]',
          )) {
            if ((el.textContent || "").includes("Syntax error in text")) {
              el.remove();
            }
          }
          return failures;
        });
        if (failedDiagrams.length > 0) {
          throw new Error(
            `Mermaid render errors in ${artifact.fileName}:\n${failedDiagrams.join("\n")}`,
          );
        }
      }

      const pdfPath = path.join(outDir, artifact.fileName);
      const stamp = approval.approved
        ? manifest.approvedWatermark
        : manifest.reviewWatermark;
      await page.pdf({
        path: pdfPath,
        format: "A4",
        printBackground: true,
        displayHeaderFooter: true,
        outline: true,
        tagged: true,
        margin: { top: "18mm", right: "14mm", bottom: "19mm", left: "14mm" },
        headerTemplate: `<div style="width:100%;font-size:7pt;color:#475569;padding:0 14mm;display:flex;justify-content:space-between;"><span>CloudML Learning Lab · Subject 603</span><span>${escapeHtml(stamp)}</span></div>`,
        footerTemplate: `<div style="width:100%;font-size:7pt;color:#475569;padding:0 14mm;display:flex;justify-content:space-between;"><span>SBCCAS (VNSGU) · Student Study Guide ${escapeHtml(manifest.version)}</span><span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span></div>`,
      });
      const sizeBytes = fs.statSync(pdfPath).size;
      generated.push({
        id: artifact.id,
        fileName: artifact.fileName,
        pdfPath,
        sizeBytes,
        approved: approval.approved,
      });
    }
  } finally {
    await browser.close();
  }

  return { mode, generated, skippedUnapproved };
}

function extractLabsSummary(labsTsPath) {
  if (!fs.existsSync(labsTsPath)) return [];
  const raw = fs.readFileSync(labsTsPath, "utf8");
  const out = [];
  const regex =
    /id:\s*"([^"]+)"[\s\S]*?unit:\s*(\d+)[\s\S]*?title:\s*"([^"]+)"[\s\S]*?(?:description|summary):\s*"([^"]+)"/g;
  let match;
  while ((match = regex.exec(raw)) !== null) {
    out.push({
      id: match[1],
      unit: Number(match[2]),
      title: match[3],
      summary: match[4],
    });
  }
  return out;
}

if (
  process.argv[1] &&
  import.meta.url.endsWith(path.basename(process.argv[1]))
) {
  const mode = process.argv[2] ?? process.env.BUILD_MODE ?? "review";
  generateEbooks(mode)
    .then((res) => {
      console.log(
        `[generate-ebook] Mode='${res.mode}', generated ${res.generated.length} PDF(s), skipped ${res.skippedUnapproved.length}.`,
      );
      for (const g of res.generated) {
        console.log(
          `  - ${g.fileName} (${Math.round(g.sizeBytes / 1024)} KB, approved=${g.approved})`,
        );
      }
    })
    .catch((err) => {
      console.error("[generate-ebook] Failed:", err);
      process.exit(1);
    });
}
