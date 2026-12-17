export interface McqQuestion {
  id: string;
  unit: number;
  subtopicId: string;
  difficulty: "foundational" | "applied" | "analytical";
  prompt: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
}

export interface ShuffledOption {
  optionId: string;
  text: string;
  canonicalIndex: 0 | 1 | 2 | 3;
}

export interface QuizEvaluation {
  score: number;
  total: number;
  percentage: number;
  details: Array<{
    questionId: string;
    selectedIndex: number | null;
    selectedOptionId?: string | null;
    correctIndex: number;
    correctOptionId: string;
    isCorrect: boolean;
  }>;
}

export function getCanonicalOptionId(
  questionId: string,
  canonicalIndex: number,
): string {
  return `${questionId}::opt${canonicalIndex}`;
}

export function hashString(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

export function createPrng(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffleArrayDeterministic<T>(items: T[], seed: number): T[] {
  const copy = [...items];
  const rand = createPrng(seed);
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Returns answer options ordered either canonically or deterministically shuffled
 * while retaining stable canonical option IDs (`U1-Q01::opt2`) for grading accuracy.
 */
export function getDisplayOptions(
  question: McqQuestion,
  shuffle: boolean,
  seed = 603,
): ShuffledOption[] {
  const indexed: ShuffledOption[] = question.options.map((text, idx) => ({
    optionId: getCanonicalOptionId(question.id, idx),
    text,
    canonicalIndex: idx as 0 | 1 | 2 | 3,
  }));
  if (!shuffle) {
    return indexed;
  }
  const qSeed = (seed ^ hashString(question.id)) >>> 0;
  return shuffleArrayDeterministic(indexed, qSeed);
}

/** Legacy positional grader (preserved for backward-compatible unit tests). */
export function evaluateQuiz(
  questions: McqQuestion[],
  answers: Record<string, number>,
): QuizEvaluation {
  let score = 0;
  const details = questions.map((q) => {
    const selectedIndex =
      typeof answers[q.id] === "number" ? answers[q.id] : null;
    const isCorrect = selectedIndex === q.correctIndex;
    const correctOptionId = getCanonicalOptionId(q.id, q.correctIndex);
    if (isCorrect) {
      score += 1;
    }
    return {
      questionId: q.id,
      selectedIndex,
      selectedOptionId:
        selectedIndex !== null
          ? getCanonicalOptionId(q.id, selectedIndex)
          : null,
      correctIndex: q.correctIndex,
      correctOptionId,
      isCorrect,
    };
  });

  const total = questions.length;
  const percentage = total > 0 ? Math.round((score / total) * 100) : 0;

  return { score, total, percentage, details };
}

/** Option-ID grader decoupled from display positions (supports safe shuffling). */
export function evaluateQuizByOptionIds(
  questions: McqQuestion[],
  selectedOptionIds: Record<string, string>,
): QuizEvaluation {
  let score = 0;
  const details = questions.map((q) => {
    const correctOptionId = getCanonicalOptionId(q.id, q.correctIndex);
    const chosenId = selectedOptionIds[q.id] ?? null;
    const match = chosenId ? chosenId.match(/::opt([0-3])$/) : null;
    const selectedIndex = match ? Number(match[1]) : null;
    const isCorrect = chosenId === correctOptionId;
    if (isCorrect) {
      score += 1;
    }
    return {
      questionId: q.id,
      selectedIndex,
      selectedOptionId: chosenId,
      correctIndex: q.correctIndex,
      correctOptionId,
      isCorrect,
    };
  });

  const total = questions.length;
  const percentage = total > 0 ? Math.round((score / total) * 100) : 0;

  return { score, total, percentage, details };
}

export interface MixedQuizSamplingOptions {
  units?: number[];
  topicGroup?: string;
  difficulty?: string;
  count?: number;
  seed?: number;
}

/**
 * Deterministically samples questions across selected units using balanced round-robin
 * unit allocation so mixed-unit practice quizzes cover the whole syllabus fairly.
 */
export function sampleMixedQuestions(
  allQuestions: McqQuestion[],
  options: MixedQuizSamplingOptions = {},
): McqQuestion[] {
  const {
    units = [1, 2, 3, 4],
    topicGroup = "all",
    difficulty = "all",
    count,
    seed = 603,
  } = options;

  const allowedUnits = new Set(units);
  const filtered = allQuestions.filter((q) => {
    if (!allowedUnits.has(q.unit)) return false;
    if (topicGroup !== "all" && !q.subtopicId.startsWith(topicGroup)) {
      return false;
    }
    if (difficulty !== "all" && q.difficulty !== difficulty) return false;
    return true;
  });

  // Group and deterministically shuffle within each unit, then round-robin interleave
  const unitBuckets = [...allowedUnits]
    .sort((a, b) => a - b)
    .map((u) =>
      shuffleArrayDeterministic(
        filtered.filter((q) => q.unit === u),
        (seed + u * 97) >>> 0,
      ),
    )
    .filter((bucket) => bucket.length > 0);

  const interleaved: McqQuestion[] = [];
  let idx = 0;
  let remaining = true;
  while (remaining) {
    remaining = false;
    for (const bucket of unitBuckets) {
      if (idx < bucket.length) {
        interleaved.push(bucket[idx]);
        remaining = true;
      }
    }
    idx += 1;
  }

  if (typeof count === "number" && count > 0 && count < interleaved.length) {
    return interleaved.slice(0, count);
  }
  return interleaved;
}
