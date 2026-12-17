import fs from "node:fs";
import path from "node:path";
import type { McqQuestion } from "./quiz";
import type { IrisFixture } from "./irisInference";

export interface SyllabusSubtopic {
  id: string;
  title: string;
}

export interface SyllabusTopicGroup {
  id: string;
  title: string;
  subtopics: SyllabusSubtopic[];
}

export interface SyllabusUnit {
  id: string;
  unitNumber: number;
  officialHeading: string;
  title: string;
  umbrellaNumber: string;
  umbrellaTitle: string;
  courseOutcomes: string[];
  requiredFunctions: string[];
  topicGroups: SyllabusTopicGroup[];
}

export interface SyllabusData {
  schemaVersion: string;
  course: {
    code: string;
    title: string;
    shortName: string;
    university: string;
    institution: string;
    programme: string;
    programmeShort: string;
    semester: string;
    academicYear: string;
    effectiveFrom: string;
    credits: number;
    ncrfCreditLevel: number;
    courseType: string;
    courseSubtype: string;
    subjectType: string;
    courseLevel: string;
    theorySubjectCode: string;
    practicalSubjectCode: string;
    officialPdf: string;
  };
  courseOutcomes: Array<{
    id: string;
    statement: string;
    cognitiveLevel: string;
    psoMapping: string[];
  }>;
  units: SyllabusUnit[];
  suggestedTools: string[];
  referenceBooks: Array<{
    index: number;
    title: string;
    authors: string;
    publisher: string;
    isbn: string;
  }>;
  teachingMethodology: string[];
  evaluationMethod: {
    internalAssessment: { components: string[]; weightage: string };
    externalAssessment: { components: string[]; weightage: string };
  };
}

export interface PracticalEntry {
  id: string;
  unit: number;
  number: number;
  title: string;
  filePath: string;
  subtopics: string[];
  functionsUsed: string[];
  executionMode: "local" | "colab_or_mock";
  objective: string;
  expectedOutputSummary: string;
  status: string;
  facultyApproved: boolean;
}

export interface NotebookEntry {
  id: string;
  unit: number;
  title: string;
  filePath: string;
  subtopics: string[];
  colabNote: string;
  localVerified: boolean;
  externalCellsNote: string;
  status: string;
  facultyApproved: boolean;
}

export interface QuizBankData {
  id: string;
  unit: number;
  title: string;
  status: string;
  facultyApproved: boolean;
  questions: McqQuestion[];
}

export interface DatasetDownloadEntry {
  filename: string;
  relPath: string;
  downloadHref: string;
  format: string;
  description: string;
  sizeBytes: number;
}

export interface MiniProjectEntry {
  id: string;
  unit: number;
  title: string;
  baseDir: string;
  packageZipName?: string;
  files: string[];
  status: string;
  facultyApproved: boolean;
}

export interface CapstoneProjectEntry {
  id: string;
  title: string;
  baseDir: string;
  packageZipName?: string;
  files: string[];
  status: string;
  facultyApproved: boolean;
}

export interface ReleaseApprovalManifest {
  schemaVersion: string;
  courseCode: string;
  lastReviewed: string;
  releaseCandidateVersion?: string;
  policyNote: string;
  releaseGates?: Record<
    string,
    { label: string; cleared: boolean; status: string }
  >;
  resources: {
    lessons: Array<{
      id: string;
      path: string;
      status: string;
      facultyApproved: boolean;
    }>;
    labs: Array<{
      id: string;
      path: string;
      status: string;
      facultyApproved: boolean;
    }>;
    practicals: {
      manifests: Array<{
        unit: number;
        manifestPath: string;
        parentApproved: boolean;
      }>;
    };
    notebooks: { manifestPath: string; parentApproved: boolean };
    mcqBanks: Array<{
      id: string;
      path: string;
      status: string;
      facultyApproved: boolean;
    }>;
    assignments: Array<{
      id: string;
      path: string;
      status: string;
      facultyApproved: boolean;
    }>;
    questionBanks: Array<{
      id: string;
      path: string;
      status: string;
      facultyApproved: boolean;
    }>;
    mockExams?: Array<{
      id: string;
      path: string;
      status: string;
      facultyApproved: boolean;
    }>;
    revisionResources: Array<{
      id: string;
      path: string;
      status: string;
      facultyApproved: boolean;
    }>;
    facultyResources: Array<{
      id: string;
      path: string;
      status: string;
      facultyApproved: boolean;
      restrictedToReview?: boolean;
    }>;
    downloadableDatasets: {
      parentApproved: boolean;
      files: string[];
    };
    miniProjects: MiniProjectEntry[];
    capstone: CapstoneProjectEntry;
  };
}

function resolveRepoRoot(): string {
  if (process.env.CLOUDML_REPO_ROOT) {
    return path.resolve(process.env.CLOUDML_REPO_ROOT);
  }
  const cwd = process.cwd();
  if (fs.existsSync(path.join(cwd, "1_Syllabus", "syllabus.json"))) {
    return cwd;
  }
  return path.resolve(cwd, "..");
}

export type BuildMode = "review" | "candidate" | "production";

export function getBuildMode(): BuildMode {
  const raw =
    process.env.BUILD_MODE ??
    (import.meta.env?.PUBLIC_BUILD_MODE as string | undefined) ??
    "review";
  if (raw === "production") return "production";
  if (raw === "candidate") return "candidate";
  return "review";
}

export function isProductionMode(): boolean {
  return getBuildMode() !== "review";
}

export function loadReleaseManifest(): ReleaseApprovalManifest {
  const root = resolveRepoRoot();
  const file = path.join(root, "docs", "RELEASE_APPROVAL_MANIFEST.json");
  return JSON.parse(fs.readFileSync(file, "utf8")) as ReleaseApprovalManifest;
}

export function isCategoryItemVisible(
  category:
    | "lessons"
    | "labs"
    | "mcqBanks"
    | "assignments"
    | "questionBanks"
    | "mockExams"
    | "revisionResources"
    | "facultyResources"
    | "miniProjects"
    | "capstone",
  id: string,
  mode: BuildMode = getBuildMode(),
): boolean {
  const manifest = loadReleaseManifest();
  if (category === "capstone") {
    const cap = manifest.resources.capstone;
    if (!cap || cap.id !== id) return false;
    if (mode === "review") return true;
    return cap.facultyApproved === true && cap.status === "faculty_approved";
  }
  const list = manifest.resources[category] ?? [];
  const entry = list.find((item) => item.id === id);
  if (!entry) return false;
  if (mode === "review") return true;
  if ("restrictedToReview" in entry && entry.restrictedToReview) return false;
  return entry.facultyApproved === true && entry.status === "faculty_approved";
}

export function loadSyllabus(): SyllabusData {
  const root = resolveRepoRoot();
  const file = path.join(root, "1_Syllabus", "syllabus.json");
  return JSON.parse(fs.readFileSync(file, "utf8")) as SyllabusData;
}

export function loadUnitPracticals(
  unit = 1,
  mode: BuildMode = getBuildMode(),
): PracticalEntry[] {
  const root = resolveRepoRoot();
  const file = path.join(
    root,
    "3_Projects_Presentations",
    "Practical_Programs",
    `Unit-${unit}`,
    "manifest.json",
  );
  if (!fs.existsSync(file)) return [];
  const parsed = JSON.parse(fs.readFileSync(file, "utf8")) as {
    practicals: PracticalEntry[];
  };
  if (mode === "review") return parsed.practicals;
  const manifest = loadReleaseManifest();
  const unitManifest = manifest.resources.practicals.manifests.find(
    (m) => m.unit === unit,
  );
  if (!unitManifest?.parentApproved) return [];
  return parsed.practicals.filter((p) => p.facultyApproved === true);
}

export function loadAllPracticals(
  mode: BuildMode = getBuildMode(),
): PracticalEntry[] {
  return [1, 2, 3, 4].flatMap((u) => loadUnitPracticals(u, mode));
}

export function loadNotebooks(
  mode: BuildMode = getBuildMode(),
): NotebookEntry[] {
  const root = resolveRepoRoot();
  const file = path.join(root, "notebooks", "manifest.json");
  if (!fs.existsSync(file)) return [];
  const parsed = JSON.parse(fs.readFileSync(file, "utf8")) as {
    notebooks: NotebookEntry[];
  };
  if (mode === "review") return parsed.notebooks;
  const manifest = loadReleaseManifest();
  if (!manifest.resources.notebooks.parentApproved) return [];
  return parsed.notebooks.filter((n) => n.facultyApproved === true);
}

export function loadUnitQuiz(
  unit = 1,
  mode: BuildMode = getBuildMode(),
): QuizBankData | null {
  const root = resolveRepoRoot();
  const file = path.join(root, "5_QuestionBank", `unit-${unit}-mcqs.json`);
  if (!fs.existsSync(file)) return null;
  const data = JSON.parse(fs.readFileSync(file, "utf8")) as QuizBankData;
  if (mode !== "review") {
    if (!data.facultyApproved || data.status !== "faculty_approved") {
      return null;
    }
  }
  return data;
}

export function loadDatasetDownloads(
  mode: BuildMode = getBuildMode(),
): DatasetDownloadEntry[] {
  const root = resolveRepoRoot();
  const manifest = loadReleaseManifest();
  const ds = manifest.resources.downloadableDatasets;
  if (mode !== "review" && !ds.parentApproved) {
    return [];
  }
  const descriptions: Record<string, string> = {
    "cloud_storage_inventory.csv":
      "12-row multi-cloud dataset catalog across S3, GCS, Azure Blob, and Drive",
    "cloud_ml_jobs.json":
      "8 structured JSON records modeling cloud ML compute workloads",
    "student_cloud_notes.txt":
      "6-line plain UTF-8 instructional file for open() exercises",
    "sensor_telemetry_large_sample.csv":
      "500-row deterministic telemetry dataset for Pandas chunksize streaming",
    "iris_new_samples.csv":
      "11 representative Iris flower measurements (normal, boundary, and edge cases)",
    "iris_model_fixture.json":
      "Verified Python StandardScaler + LogisticRegression weights and reference predictions",
    "iris_batch_valid.csv":
      "30 valid labeled/traceable Iris batch records for Unit 3–4 scoring & validation",
    "iris_batch_with_errors.csv":
      "8 mixed rows containing non-numeric strings, NaN, Inf, and non-positive outliers",
    "iris_cloud_batch_1000.csv":
      "1,000-row deterministic batch CSV for Pandas chunksize & MP02 throughput experiments",
    "iris_batch_expected_predictions.csv":
      "Deterministic reference predictions for iris_batch_valid.csv",
    "iris_api_sample_request.json":
      "Canonical single-record JSON request fixture for Flask POST /predict",
    "iris_api_batch_request.json":
      "Canonical multi-record JSON batch fixture for Flask POST /predict-batch",
    "iris_api_expected_responses.json":
      "Verified reference API JSON response fixture matching Scikit-learn pipeline outputs",
  };
  return ds.files.map((relPath) => {
    const filename = path.basename(relPath);
    const full = path.join(root, relPath);
    const sizeBytes = fs.existsSync(full) ? fs.statSync(full).size : 0;
    const ext = path.extname(filename).replace(".", "").toUpperCase();
    return {
      filename,
      relPath,
      downloadHref: `resources/datasets/${filename}`,
      format: ext,
      description:
        descriptions[filename] ?? "Deterministic Subject 603 sample dataset",
      sizeBytes,
    };
  });
}

export function loadIrisFixture(
  mode: BuildMode = getBuildMode(),
): IrisFixture | null {
  if (!isCategoryItemVisible("labs", "L06", mode)) {
    return null;
  }
  if (mode !== "review") {
    const manifest = loadReleaseManifest();
    if (!manifest.resources.downloadableDatasets.parentApproved) {
      return null;
    }
  }
  const root = resolveRepoRoot();
  const file = path.join(root, "datasets", "iris_model_fixture.json");
  if (!fs.existsSync(file)) return null;
  return JSON.parse(fs.readFileSync(file, "utf8")) as IrisFixture;
}

export function readRepoTextFile(relPath: string): string {
  const root = resolveRepoRoot();
  const full = path.join(root, relPath);
  if (!fs.existsSync(full)) return "";
  return fs.readFileSync(full, "utf8");
}
