import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  isCategoryItemVisible,
  loadAllPracticals,
  loadDatasetDownloads,
  loadIrisFixture,
  loadNotebooks,
  loadReleaseManifest,
  loadSyllabus,
  loadUnitPracticals,
  loadUnitQuiz,
} from "../src/lib/contentLoader";
import { evaluateQuiz } from "../src/lib/quiz";
import { evaluateEligibility } from "../scripts/eligibility.mjs";
import { syncPublicResources } from "../scripts/sync-public-resources.mjs";

describe("syllabus, quiz, cumulative Batch C inventory, and release eligibility", () => {
  it("loads official 4-unit, 16-group, 48-subtopic syllabus", () => {
    const syllabus = loadSyllabus();
    expect(syllabus.units).toHaveLength(4);
    const groups = syllabus.units.flatMap((u) => u.topicGroups);
    expect(groups).toHaveLength(16);
    const subtopics = groups.flatMap((g) => g.subtopics);
    expect(subtopics).toHaveLength(48);
    expect(syllabus.courseOutcomes).toHaveLength(5);
    expect(syllabus.referenceBooks).toHaveLength(10);
  });

  it("loads Units 1–4 MCQs (162+) and scores answers accurately", () => {
    const quizzes = [1, 2, 3, 4].map((u) => loadUnitQuiz(u, "review"));
    for (const q of quizzes) {
      expect(q).not.toBeNull();
      expect(q!.questions.length).toBeGreaterThanOrEqual(40);
    }
    const total = quizzes.reduce((acc, q) => acc + q!.questions.length, 0);
    expect(total).toBeGreaterThanOrEqual(162);

    const q4 = quizzes[3]!;
    const allCorrect4 = Object.fromEntries(
      q4.questions.map((q) => [q.id, q.correctIndex]),
    );
    const eval4 = evaluateQuiz(q4.questions, allCorrect4);
    expect(eval4.score).toBe(q4.questions.length);
    expect(eval4.percentage).toBe(100);
  });

  it("loads cumulative Batch C practicals (40), notebooks (16), and datasets (13) in review mode", () => {
    for (const u of [1, 2, 3, 4]) {
      expect(loadUnitPracticals(u, "review")).toHaveLength(10);
    }
    expect(loadAllPracticals("review")).toHaveLength(40);
    expect(loadNotebooks("review")).toHaveLength(16);
    expect(loadDatasetDownloads("review")).toHaveLength(13);
  });

  it("enforces comprehensive version-bound eligibility across all Batch A–D categories and release gates", () => {
    const manifest = loadReleaseManifest();
    const isSanitizedPublic = manifest.resources.facultyResources.length === 0;

    const review = evaluateEligibility("review");
    expect(review.categories.lessons.checked).toBe(16);
    expect(review.categories.labs.checked).toBe(12);
    expect(review.categories.practicals.checked).toBe(40);
    expect(review.categories.notebooks.checked).toBe(16);
    expect(review.categories.mcqBanks.checked).toBe(4);
    expect(review.categories.assignments.checked).toBe(4);
    expect(review.categories.questionBanks.checked).toBe(5);
    expect(review.categories.mockExams.checked).toBe(3);
    expect(review.categories.revisionResources.checked).toBe(4);
    expect(review.categories.facultyResources.checked).toBe(
      isSanitizedPublic ? 0 : 5,
    );
    expect(review.categories.downloadableDatasets.checked).toBe(13);
    expect(review.categories.miniProjects.checked).toBe(3);
    expect(review.categories.capstone.checked).toBe(1);
    expect(review.issues).toHaveLength(0);

    const cand = evaluateEligibility("candidate");
    expect(cand.categories.lessons.approved).toBe(16);
    expect(cand.categories.labs.approved).toBe(12);
    expect(cand.categories.practicals.approved).toBe(40);
    expect(cand.categories.notebooks.approved).toBe(16);
    expect(cand.categories.mcqBanks.approved).toBe(4);
    expect(cand.categories.assignments.approved).toBe(4);
    expect(cand.categories.questionBanks.approved).toBe(5);
    expect(cand.categories.mockExams.approved).toBe(3);
    expect(cand.categories.revisionResources.approved).toBe(4);
    expect(cand.categories.facultyResources.approved).toBe(0);
    expect(cand.categories.downloadableDatasets.approved).toBe(13);
    expect(cand.categories.miniProjects.approved).toBe(3);
    expect(cand.categories.capstone.approved).toBe(1);
    expect(cand.issues.every((i) => i.startsWith("Release gate gate"))).toBe(
      true,
    );

    const prod = evaluateEligibility("production");
    expect(prod.categories.facultyResources.restrictedExcluded).toBe(
      isSanitizedPublic ? 0 : 5,
    );
    // Until Gates 6 & 7 external authorization are granted, production MUST stay blocked cleanly
    if (!manifest.releaseGates?.gate6_githubPublicationAuth?.cleared) {
      expect(
        prod.issues.some((i) => i.includes("gate6_githubPublicationAuth")),
      ).toBe(true);
    }
    if (!manifest.releaseGates?.gate7_websiteDeploymentAuth?.cleared) {
      expect(
        prod.issues.some((i) => i.includes("gate7_websiteDeploymentAuth")),
      ).toBe(true);
    }
  });

  it("negative leakage & production resource visibility checks across Units 1–4", () => {
    const manifest = loadReleaseManifest();
    const isSanitizedPublic = manifest.resources.facultyResources.length === 0;
    expect(manifest.resources.facultyResources).toHaveLength(
      isSanitizedPublic ? 0 : 5,
    );
    expect(
      manifest.resources.facultyResources.every(
        (f) => f.restrictedToReview && !f.facultyApproved,
      ),
    ).toBe(true);

    for (const u of [1, 2, 3, 4]) {
      expect(loadUnitPracticals(u, "production")).toHaveLength(10);
      expect(loadUnitQuiz(u, "production")).not.toBeNull();
      expect(
        isCategoryItemVisible(
          "assignments",
          `unit-${u}-assignment`,
          "production",
        ),
      ).toBe(true);
      expect(
        isCategoryItemVisible(
          "questionBanks",
          `unit-${u}-question-bank`,
          "production",
        ),
      ).toBe(true);
      expect(
        isCategoryItemVisible(
          "revisionResources",
          `unit-${u}-revision`,
          "production",
        ),
      ).toBe(true);
      // Restricted faculty guides must NEVER be visible in production mode
      expect(
        isCategoryItemVisible(
          "facultyResources",
          `unit-${u}-faculty-guide`,
          "production",
        ),
      ).toBe(false);
    }
    expect(
      isCategoryItemVisible(
        "facultyResources",
        "faculty-mock-exam-keys",
        "production",
      ),
    ).toBe(false);

    expect(loadNotebooks("production")).toHaveLength(16);
    expect(loadDatasetDownloads("production")).toHaveLength(13);
    expect(loadIrisFixture("production")).not.toBeNull();

    for (let i = 1; i <= 12; i += 1) {
      const labId = `L${String(i).padStart(2, "0")}`;
      expect(isCategoryItemVisible("labs", labId, "production")).toBe(true);
    }
    for (const mpId of ["MP01", "MP02", "MP03"]) {
      expect(isCategoryItemVisible("miniProjects", mpId, "production")).toBe(
        true,
      );
    }
    expect(
      isCategoryItemVisible(
        "capstone",
        "capstone-cloud-ml-service",
        "production",
      ),
    ).toBe(true);

    const prodSync = syncPublicResources("production");
    expect(prodSync.copiedCount).toBeGreaterThanOrEqual(124);
    expect(prodSync.copied).not.toContain(
      "assessments/FACULTY_ONLY_Mock_Exam_Answer_Keys.md",
    );

    // 120 Batch A-C items + 4 Batch D assessment packs + up to 6 generated PDF eBooks
    const reviewSync = syncPublicResources("review");
    expect(reviewSync.copiedCount).toBeGreaterThanOrEqual(124);
    expect(reviewSync.copied).toContain(
      "assessments/Mock_Exam_01_Foundations_to_APIs.md",
    );
    expect(reviewSync.copied).toContain(
      "assessments/Practical_and_Viva_Preparation_Pack.md",
    );
    expect(reviewSync.copied).not.toContain(
      "assessments/FACULTY_ONLY_Mock_Exam_Answer_Keys.md",
    );
    for (const expectedZip of [
      "packages/unit-2-practicals-package.zip",
      "packages/unit-3-practicals-package.zip",
      "packages/unit-4-practicals-package.zip",
      "packages/mp01-iris-model-deployment-package.zip",
      "packages/mp02-cloud-batch-prediction-package.zip",
      "packages/mp03-flask-ml-prediction-api-package.zip",
      "packages/capstone-cloud-ml-service-package.zip",
    ]) {
      expect(reviewSync.copied).toContain(expectedZip);
    }

    const publicResourcesDir = path.resolve(
      process.cwd(),
      "public",
      "resources",
    );
    for (const u of [1, 2, 3, 4]) {
      expect(
        fs.existsSync(
          path.join(publicResourcesDir, `Unit-${u}_Faculty_Teaching_Guide.md`),
        ),
      ).toBe(false);
    }
  });
});
