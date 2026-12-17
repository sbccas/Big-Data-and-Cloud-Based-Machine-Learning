export const PROGRESS_STORAGE_KEY = "cloudml_lab_progress_v1";
export const PROGRESS_SCHEMA_VERSION = 2 as const;

export interface QuizAttempt {
  quizId: string;
  score: number;
  total: number;
  percentage: number;
  completedAt: string;
  mode?: "unit" | "mixed";
  answerFormat?: "option_id" | "legacy_aggregate";
  incorrectQuestionIds?: string[];
  incorrectSubtopics?: string[];
  elapsedSeconds?: number;
}

export interface ProgressState {
  version: typeof PROGRESS_SCHEMA_VERSION;
  migratedFromVersion?: 1;
  localDisplayName?: string;
  completedLessons: string[];
  completedLabs: string[];
  completedPracticals: string[];
  completedNotebooks: string[];
  completedMiniProjects: string[];
  quizAttempts: Record<string, QuizAttempt>;
  quizHistory: QuizAttempt[];
  updatedAt: string;
}

export interface LoadProgressResult {
  state: ProgressState;
  recoveredFromCorruption: boolean;
  migratedFromV1?: boolean;
}

export interface PassportBadge {
  id: string;
  unit: number;
  title: string;
  description: string;
  earned: boolean;
  requirement: string;
}

export function createEmptyProgress(): ProgressState {
  return {
    version: PROGRESS_SCHEMA_VERSION,
    completedLessons: [],
    completedLabs: [],
    completedPracticals: [],
    completedNotebooks: [],
    completedMiniProjects: [],
    quizAttempts: {},
    quizHistory: [],
    updatedAt: new Date().toISOString(),
  };
}

function uniqueStringArray(val: unknown): string[] {
  if (!Array.isArray(val)) return [];
  const seen = new Set<string>();
  for (const item of val) {
    if (typeof item === "string" && item.trim().length > 0) {
      seen.add(item.trim());
    }
  }
  return [...seen];
}

function sanitizeQuizAttempts(val: unknown): Record<string, QuizAttempt> {
  if (!val || typeof val !== "object" || Array.isArray(val)) return {};
  const result: Record<string, QuizAttempt> = {};
  for (const [key, rawAttempt] of Object.entries(val)) {
    if (!rawAttempt || typeof rawAttempt !== "object") continue;
    const rec = rawAttempt as Record<string, unknown>;
    if (
      typeof rec.quizId === "string" &&
      typeof rec.score === "number" &&
      Number.isFinite(rec.score) &&
      typeof rec.total === "number" &&
      Number.isFinite(rec.total) &&
      rec.total > 0 &&
      typeof rec.percentage === "number" &&
      Number.isFinite(rec.percentage) &&
      typeof rec.completedAt === "string"
    ) {
      const sanitized: QuizAttempt = {
        quizId: rec.quizId,
        score: Math.max(0, Math.min(rec.total, rec.score)),
        total: rec.total,
        percentage: Math.max(0, Math.min(100, rec.percentage)),
        completedAt: rec.completedAt,
      };
      if (rec.mode === "unit" || rec.mode === "mixed") {
        sanitized.mode = rec.mode;
      }
      if (
        rec.answerFormat === "option_id" ||
        rec.answerFormat === "legacy_aggregate"
      ) {
        sanitized.answerFormat = rec.answerFormat;
      }
      if (Array.isArray(rec.incorrectQuestionIds)) {
        sanitized.incorrectQuestionIds = uniqueStringArray(
          rec.incorrectQuestionIds,
        );
      }
      if (Array.isArray(rec.incorrectSubtopics)) {
        sanitized.incorrectSubtopics = uniqueStringArray(
          rec.incorrectSubtopics,
        );
      }
      if (
        typeof rec.elapsedSeconds === "number" &&
        Number.isFinite(rec.elapsedSeconds) &&
        rec.elapsedSeconds >= 0
      ) {
        sanitized.elapsedSeconds = Math.round(rec.elapsedSeconds);
      }
      result[key] = sanitized;
    }
  }
  return result;
}

function sanitizeQuizHistory(
  val: unknown,
  fallbackAttempts: Record<string, QuizAttempt>,
): QuizAttempt[] {
  if (Array.isArray(val)) {
    const out: QuizAttempt[] = [];
    for (let i = 0; i < val.length; i += 1) {
      const wrapped = sanitizeQuizAttempts({ [String(i)]: val[i] });
      if (wrapped[String(i)]) {
        out.push(wrapped[String(i)]);
      }
    }
    return out.slice(-50);
  }
  return Object.values(fallbackAttempts).slice(-50);
}

export function parseProgressPayload(raw: string): ProgressState | null {
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return null;
    }
    if (parsed.version !== 1 && parsed.version !== PROGRESS_SCHEMA_VERSION) {
      return null;
    }
    const isLegacyV1 = parsed.version === 1;
    const rawAttempts = sanitizeQuizAttempts(parsed.quizAttempts);
    const quizAttempts = isLegacyV1
      ? Object.fromEntries(
          Object.entries(rawAttempts).map(([k, att]) => [
            k,
            {
              ...att,
              answerFormat: att.answerFormat ?? ("legacy_aggregate" as const),
            },
          ]),
        )
      : rawAttempts;

    const base: ProgressState = {
      version: PROGRESS_SCHEMA_VERSION,
      completedLessons: uniqueStringArray(parsed.completedLessons),
      completedLabs: uniqueStringArray(parsed.completedLabs),
      completedPracticals: uniqueStringArray(parsed.completedPracticals),
      completedNotebooks: uniqueStringArray(parsed.completedNotebooks),
      // Backward-compatible default when loading older Batch A v1 payloads
      completedMiniProjects: uniqueStringArray(parsed.completedMiniProjects),
      quizAttempts,
      quizHistory: sanitizeQuizHistory(parsed.quizHistory, quizAttempts),
      updatedAt:
        typeof parsed.updatedAt === "string"
          ? parsed.updatedAt
          : new Date().toISOString(),
    };
    if (isLegacyV1) {
      base.migratedFromVersion = 1;
    } else if (parsed.migratedFromVersion === 1) {
      base.migratedFromVersion = 1;
    }
    if (
      typeof parsed.localDisplayName === "string" &&
      parsed.localDisplayName.trim().length > 0
    ) {
      base.localDisplayName = parsed.localDisplayName.trim().slice(0, 60);
    }
    return base;
  } catch {
    return null;
  }
}

export function loadProgress(storage?: Storage): LoadProgressResult {
  const target =
    storage ??
    (typeof window !== "undefined" ? window.localStorage : undefined);
  if (!target) {
    return { state: createEmptyProgress(), recoveredFromCorruption: false };
  }

  let raw: string | null;
  try {
    raw = target.getItem(PROGRESS_STORAGE_KEY);
  } catch {
    return { state: createEmptyProgress(), recoveredFromCorruption: true };
  }

  if (!raw) {
    return { state: createEmptyProgress(), recoveredFromCorruption: false };
  }

  const parsed = parseProgressPayload(raw);
  if (!parsed) {
    const fresh = createEmptyProgress();
    try {
      target.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(fresh));
    } catch {
      // Ignore storage quota errors
    }
    return { state: fresh, recoveredFromCorruption: true };
  }

  const wasV1 = /"version"\s*:\s*1\b/.test(raw);
  if (wasV1) {
    saveProgress(parsed, target);
    return {
      state: parsed,
      recoveredFromCorruption: false,
      migratedFromV1: true,
    };
  }

  return { state: parsed, recoveredFromCorruption: false };
}

export function saveProgress(state: ProgressState, storage?: Storage): void {
  const target =
    storage ??
    (typeof window !== "undefined" ? window.localStorage : undefined);
  if (!target) return;
  const next: ProgressState = {
    ...state,
    version: PROGRESS_SCHEMA_VERSION,
    updatedAt: new Date().toISOString(),
  };
  try {
    target.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors in restricted environments
  }
}

export type ProgressCategory =
  | "completedLessons"
  | "completedLabs"
  | "completedPracticals"
  | "completedNotebooks"
  | "completedMiniProjects";

export function toggleItemCompletion(
  category: ProgressCategory,
  id: string,
  completed?: boolean,
  storage?: Storage,
): ProgressState {
  const { state } = loadProgress(storage);
  const current = new Set(state[category]);
  const shouldMark = completed ?? !current.has(id);
  if (shouldMark) {
    current.add(id);
  } else {
    current.delete(id);
  }
  const next: ProgressState = {
    ...state,
    [category]: [...current],
    updatedAt: new Date().toISOString(),
  };
  saveProgress(next, storage);
  return next;
}

export function recordQuizAttempt(
  attempt: Omit<QuizAttempt, "percentage" | "completedAt">,
  storage?: Storage,
): ProgressState {
  const { state } = loadProgress(storage);
  const percentage =
    attempt.total > 0 ? Math.round((attempt.score / attempt.total) * 100) : 0;
  const fullAttempt: QuizAttempt = {
    ...attempt,
    percentage,
    completedAt: new Date().toISOString(),
  };
  const next: ProgressState = {
    ...state,
    quizAttempts: {
      ...state.quizAttempts,
      [attempt.quizId]: fullAttempt,
    },
    quizHistory: [...(state.quizHistory ?? []), fullAttempt].slice(-50),
    updatedAt: new Date().toISOString(),
  };
  saveProgress(next, storage);
  return next;
}

export function setLocalDisplayName(
  displayName: string,
  storage?: Storage,
): ProgressState {
  const { state } = loadProgress(storage);
  const cleaned = displayName.trim().slice(0, 60);
  const next: ProgressState = {
    ...state,
    localDisplayName: cleaned || undefined,
    updatedAt: new Date().toISOString(),
  };
  saveProgress(next, storage);
  return next;
}

export function resetProgress(storage?: Storage): ProgressState {
  const fresh = createEmptyProgress();
  saveProgress(fresh, storage);
  return fresh;
}

export function exportProgressJson(storage?: Storage): string {
  const { state } = loadProgress(storage);
  return JSON.stringify(state, null, 2);
}

export function importProgressJson(
  rawJson: string,
  storage?: Storage,
): { ok: true; state: ProgressState } | { ok: false; error: string } {
  const parsed = parseProgressPayload(rawJson);
  if (!parsed) {
    return {
      ok: false,
      error:
        "Invalid progress file. Expected CloudML Lab schema version 1 or 2 JSON without personal credentials.",
    };
  }
  saveProgress(parsed, storage);
  return { ok: true, state: parsed };
}

export function computePassportBadges(state: ProgressState): PassportBadge[] {
  const unit1Lessons = ["1.1", "1.2", "1.3", "1.4"];
  const unit1Labs = ["L01", "L02", "L03"];
  const unit1Quiz = state.quizAttempts["unit-1-quiz"];

  const unit2Lessons = ["2.1", "2.2", "2.3", "2.4"];
  const unit2Labs = ["L04", "L05", "L06"];
  const unit2Quiz = state.quizAttempts["unit-2-quiz"];

  const unit3Lessons = ["3.1", "3.2", "3.3", "3.4"];
  const unit3Labs = ["L07", "L08", "L09"];
  const unit3Quiz = state.quizAttempts["unit-3-quiz"];

  const unit4Lessons = ["4.1", "4.2", "4.3", "4.4"];
  const unit4Labs = ["L10", "L11", "L12"];
  const unit4Quiz = state.quizAttempts["unit-4-quiz"];

  return [
    {
      id: "cloud-navigator",
      unit: 1,
      title: "Cloud Foundations Navigator",
      description:
        "Completed Lesson 1.1 and explored Cloud Computing Explorer (L01).",
      earned:
        state.completedLessons.includes("1.1") &&
        state.completedLabs.includes("L01"),
      requirement: "Lesson 1.1 + Lab L01",
    },
    {
      id: "storage-architect",
      unit: 1,
      title: "Distributed Storage Explorer",
      description: "Completed Lesson 1.2 and simulated object storage (L02).",
      earned:
        state.completedLessons.includes("1.2") &&
        state.completedLabs.includes("L02"),
      requirement: "Lesson 1.2 + Lab L02",
    },
    {
      id: "colab-practitioner",
      unit: 1,
      title: "Colab & Drive Integrator",
      description: "Completed Lessons 1.3 & 1.4 plus Virtual Colab Lab (L03).",
      earned:
        state.completedLessons.includes("1.3") &&
        state.completedLessons.includes("1.4") &&
        state.completedLabs.includes("L03"),
      requirement: "Lessons 1.3, 1.4 + Lab L03",
    },
    {
      id: "unit-1-scholar",
      unit: 1,
      title: "Unit 1 Scholar (Cloud & Storage)",
      description:
        "Completed all 4 Unit 1 lessons, all 3 Unit 1 labs, and scored >= 70% on Unit 1 Quiz.",
      earned:
        unit1Lessons.every((id) => state.completedLessons.includes(id)) &&
        unit1Labs.every((id) => state.completedLabs.includes(id)) &&
        Boolean(unit1Quiz && unit1Quiz.percentage >= 70),
      requirement: "All Unit 1 lessons & labs + >= 70% quiz score",
    },
    {
      id: "ml-deployment-explorer",
      unit: 2,
      title: "ML Deployment Explorer",
      description:
        "Completed Lesson 2.1 and stepped through ML Deployment Workflow Visualizer (L04).",
      earned:
        state.completedLessons.includes("2.1") &&
        state.completedLabs.includes("L04"),
      requirement: "Lesson 2.1 + Lab L04",
    },
    {
      id: "model-persistence-practitioner",
      unit: 2,
      title: "Model Persistence Practitioner",
      description:
        "Completed Lessons 2.2 & 2.3 and explored Pickle & Joblib Explorer (L05).",
      earned:
        state.completedLessons.includes("2.2") &&
        state.completedLessons.includes("2.3") &&
        state.completedLabs.includes("L05"),
      requirement: "Lessons 2.2, 2.3 + Lab L05",
    },
    {
      id: "prediction-explorer",
      unit: 2,
      title: "Prediction & Probability Explorer",
      description:
        "Completed Lesson 2.4 and verified predict() / predict_proba() in Lab L06.",
      earned:
        state.completedLessons.includes("2.4") &&
        state.completedLabs.includes("L06"),
      requirement: "Lesson 2.4 + Lab L06",
    },
    {
      id: "unit-2-scholar",
      unit: 2,
      title: "Unit 2 Learning Completion (Model Deployment)",
      description:
        "Completed all 4 Unit 2 lessons, Labs L04–L06, and scored >= 70% on Unit 2 Quiz.",
      earned:
        unit2Lessons.every((id) => state.completedLessons.includes(id)) &&
        unit2Labs.every((id) => state.completedLabs.includes(id)) &&
        Boolean(unit2Quiz && unit2Quiz.percentage >= 70),
      requirement: "All Unit 2 lessons & labs + >= 70% Unit 2 quiz score",
    },
    {
      id: "batch-chunk-architect",
      unit: 3,
      title: "Chunked Ingestion Architect",
      description:
        "Completed Lesson 3.1 and explored read_csv(chunksize) memory trade-offs in Lab L07.",
      earned:
        state.completedLessons.includes("3.1") &&
        state.completedLabs.includes("L07"),
      requirement: "Lesson 3.1 + Lab L07",
    },
    {
      id: "scaling-guardian",
      unit: 3,
      title: "Feature Scaling Guardian",
      description:
        "Completed Lessons 3.2 & 3.3 and verified StandardScaler() reuse in Lab L08.",
      earned:
        state.completedLessons.includes("3.2") &&
        state.completedLessons.includes("3.3") &&
        state.completedLabs.includes("L08"),
      requirement: "Lessons 3.2, 3.3 + Lab L08",
    },
    {
      id: "cloud-batch-operator",
      unit: 3,
      title: "Cloud Batch Operator",
      description:
        "Completed Lesson 3.4 and traced end-to-end chunked CSV inference in Lab L09.",
      earned:
        state.completedLessons.includes("3.4") &&
        state.completedLabs.includes("L09"),
      requirement: "Lesson 3.4 + Lab L09",
    },
    {
      id: "unit-3-scholar",
      unit: 3,
      title: "Unit 3 Learning Completion (Cloud Data & Batch ML)",
      description:
        "Completed all 4 Unit 3 lessons, Labs L07–L09, and scored >= 70% on Unit 3 Quiz.",
      earned:
        unit3Lessons.every((id) => state.completedLessons.includes(id)) &&
        unit3Labs.every((id) => state.completedLabs.includes(id)) &&
        Boolean(unit3Quiz && unit3Quiz.percentage >= 70),
      requirement: "All Unit 3 lessons & labs + >= 70% Unit 3 quiz score",
    },
    {
      id: "http-protocol-inspector",
      unit: 4,
      title: "HTTP Contract Inspector",
      description:
        "Completed Lesson 4.1 and explored ML API status codes and payloads in Lab L10.",
      earned:
        state.completedLessons.includes("4.1") &&
        state.completedLabs.includes("L10"),
      requirement: "Lesson 4.1 + Lab L10",
    },
    {
      id: "flask-api-builder",
      unit: 4,
      title: "Flask ML API Builder",
      description:
        "Completed Lessons 4.2 & 4.4 and tested Flask route & JSON prediction behavior in Lab L11.",
      earned:
        state.completedLessons.includes("4.2") &&
        state.completedLessons.includes("4.4") &&
        state.completedLabs.includes("L11"),
      requirement: "Lessons 4.2, 4.4 + Lab L11",
    },
    {
      id: "capstone-integrator",
      unit: 4,
      title: "End-to-End Capstone Integrator",
      description:
        "Completed Lesson 4.3 and traced the full CloudML architecture in Lab L12.",
      earned:
        state.completedLessons.includes("4.3") &&
        state.completedLabs.includes("L12"),
      requirement: "Lesson 4.3 + Lab L12",
    },
    {
      id: "unit-4-scholar",
      unit: 4,
      title: "Unit 4 & Capstone Completion (Cloud ML APIs)",
      description:
        "Completed all 4 Unit 4 lessons, Labs L10–L12, and scored >= 70% on Unit 4 Quiz.",
      earned:
        unit4Lessons.every((id) => state.completedLessons.includes(id)) &&
        unit4Labs.every((id) => state.completedLabs.includes(id)) &&
        Boolean(unit4Quiz && unit4Quiz.percentage >= 70),
      requirement: "All Unit 4 lessons & labs + >= 70% Unit 4 quiz score",
    },
    {
      id: "full-syllabus-revision-explorer",
      unit: 4,
      title: "Full-Syllabus Revision Explorer",
      description:
        "Completed all 16 canonical lessons and completed a Mixed-Unit Full-Syllabus practice quiz (or passed all 4 unit quizzes >= 70%).",
      earned:
        [
          ...unit1Lessons,
          ...unit2Lessons,
          ...unit3Lessons,
          ...unit4Lessons,
        ].every((id) => state.completedLessons.includes(id)) &&
        (Boolean(state.quizAttempts["mixed-full-syllabus"]) ||
          [unit1Quiz, unit2Quiz, unit3Quiz, unit4Quiz].every((q) =>
            Boolean(q && q.percentage >= 70),
          )),
      requirement:
        "All 16 lessons + Full-Syllabus Quiz (or all 4 unit quizzes >= 70%)",
    },
    {
      id: "cloudml-capstone-explorer",
      unit: 4,
      title: "CloudML Capstone Practitioner",
      description:
        "Completed End-to-End Capstone Explorer (L12) and logged local execution of Capstone (CAP01).",
      earned:
        state.completedLabs.includes("L12") &&
        (state.completedMiniProjects.includes("CAPSTONE") ||
          state.completedMiniProjects.includes("CAP01")),
      requirement: "Lab L12 + Self-reported Capstone execution",
    },
    {
      id: "cloudml-journey-complete",
      unit: 4,
      title: "CloudML Learning Journey Complete",
      description:
        "Browser-local self-study milestone: completed all 16 lessons, all 12 labs, and >= 70% on all 4 unit quizzes.",
      earned:
        [
          ...unit1Lessons,
          ...unit2Lessons,
          ...unit3Lessons,
          ...unit4Lessons,
        ].every((id) => state.completedLessons.includes(id)) &&
        [...unit1Labs, ...unit2Labs, ...unit3Labs, ...unit4Labs].every((id) =>
          state.completedLabs.includes(id),
        ) &&
        [unit1Quiz, unit2Quiz, unit3Quiz, unit4Quiz].every((q) =>
          Boolean(q && q.percentage >= 70),
        ),
      requirement: "All 16 lessons + all 12 labs + >= 70% on Units 1–4 quizzes",
    },
  ];
}
