import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  XCircle,
  RotateCcw,
  Award,
  Shuffle,
  Clock,
  Filter,
} from "lucide-react";
import {
  evaluateQuizByOptionIds,
  getCanonicalOptionId,
  getDisplayOptions,
  sampleMixedQuestions,
  type McqQuestion,
} from "../../lib/quiz";
import { recordQuizAttempt } from "../../lib/progress";

interface QuizEngineProps {
  quizId: string;
  title: string;
  questions: McqQuestion[];
  mode?: "unit" | "mixed";
  allowMixedControls?: boolean;
  defaultCount?: number | "all";
  defaultShuffle?: boolean;
  initialSeed?: number;
  defaultTimerLimitSeconds?: number;
}

export function QuizEngine({
  quizId,
  title,
  questions,
  mode = "unit",
  allowMixedControls = false,
  defaultCount = "all",
  defaultShuffle = false,
  initialSeed = 603,
  defaultTimerLimitSeconds,
}: QuizEngineProps) {
  const [unitFilter, setUnitFilter] = useState<string>("all");
  const [topicFilter, setTopicFilter] = useState<string>("all");
  const [difficultyFilter, setDifficultyFilter] = useState<string>("all");
  const [questionCount, setQuestionCount] = useState<string>(
    String(defaultCount),
  );
  const [shuffleEnabled, setShuffleEnabled] = useState<boolean>(defaultShuffle);
  const [shuffleSeed, setShuffleSeed] = useState<number>(initialSeed);
  const [timerEnabled, setTimerEnabled] = useState<boolean>(false);
  const [timerPresetMinutes, setTimerPresetMinutes] = useState<string>("auto");
  const [timerSession, setTimerSession] = useState<number>(0);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [timedOut, setTimedOut] = useState<boolean>(false);
  const [showIncorrectOnly, setShowIncorrectOnly] = useState<boolean>(false);
  const [selectedOptionIds, setSelectedOptionIds] = useState<
    Record<string, string>
  >({});
  const [submitted, setSubmitted] = useState<boolean>(false);

  const availableTopics = useMemo(() => {
    const groups = new Set<string>();
    for (const q of questions) {
      const parts = q.subtopicId.split(".");
      if (parts.length >= 2) {
        groups.add(`${parts[0]}.${parts[1]}`);
      }
    }
    return [...groups].sort((a, b) => a.localeCompare(b));
  }, [questions]);

  const visibleQuestions = useMemo(() => {
    const targetUnits =
      unitFilter === "all" ? [1, 2, 3, 4] : [Number(unitFilter)];
    const parsedCount =
      questionCount === "all"
        ? undefined
        : Math.max(1, Number(questionCount) || 20);

    if (allowMixedControls || mode === "mixed") {
      return sampleMixedQuestions(questions, {
        units: targetUnits,
        topicGroup: topicFilter,
        difficulty: difficultyFilter,
        count: parsedCount,
        seed: shuffleSeed,
      });
    }

    const filtered = questions.filter((q) => {
      if (topicFilter !== "all" && !q.subtopicId.startsWith(topicFilter)) {
        return false;
      }
      if (difficultyFilter !== "all" && q.difficulty !== difficultyFilter) {
        return false;
      }
      return true;
    });
    if (typeof parsedCount === "number" && parsedCount < filtered.length) {
      return filtered.slice(0, parsedCount);
    }
    return filtered;
  }, [
    questions,
    unitFilter,
    topicFilter,
    difficultyFilter,
    questionCount,
    allowMixedControls,
    mode,
    shuffleSeed,
  ]);

  const evaluation = useMemo(
    () => evaluateQuizByOptionIds(visibleQuestions, selectedOptionIds),
    [visibleQuestions, selectedOptionIds],
  );

  const answeredCount = visibleQuestions.filter(
    (q) => typeof selectedOptionIds[q.id] === "string",
  ).length;

  const isFilteredPractice =
    unitFilter !== "all" ||
    topicFilter !== "all" ||
    difficultyFilter !== "all" ||
    questionCount !== String(defaultCount);

  const timerLimitSeconds = useMemo(() => {
    if (timerPresetMinutes === "auto") {
      return (
        defaultTimerLimitSeconds ?? Math.max(60, visibleQuestions.length * 60)
      );
    }
    return Math.max(60, Number(timerPresetMinutes) * 60);
  }, [timerPresetMinutes, defaultTimerLimitSeconds, visibleQuestions.length]);

  const remainingSeconds = Math.max(0, timerLimitSeconds - elapsedSeconds);

  const submitQuiz = useCallback(
    (expiredByTimer = false) => {
      if (submitted) return;
      setSubmitted(true);
      setTimedOut(expiredByTimer);
      setShowIncorrectOnly(false);

      const incorrectDetails = evaluation.details.filter((d) => !d.isCorrect);
      const incorrectQuestionIds = incorrectDetails.map((d) => d.questionId);
      const subtopicSet = new Set<string>();
      for (const d of incorrectDetails) {
        const matchQ = visibleQuestions.find((q) => q.id === d.questionId);
        if (matchQ) subtopicSet.add(matchQ.subtopicId);
      }

      if (!isFilteredPractice || mode === "mixed") {
        recordQuizAttempt({
          quizId:
            isFilteredPractice && mode === "mixed"
              ? `${quizId}-filtered`
              : quizId,
          score: evaluation.score,
          total: evaluation.total,
          mode,
          answerFormat: "option_id",
          incorrectQuestionIds,
          incorrectSubtopics: [...subtopicSet],
          elapsedSeconds: timerEnabled
            ? expiredByTimer
              ? timerLimitSeconds
              : elapsedSeconds
            : undefined,
        });
      }
    },
    [
      submitted,
      evaluation,
      visibleQuestions,
      isFilteredPractice,
      mode,
      quizId,
      timerEnabled,
      timerLimitSeconds,
      elapsedSeconds,
    ],
  );

  useEffect(() => {
    if (!timerEnabled || submitted) return;
    const startMs = Date.now();
    const id = window.setInterval(() => {
      setElapsedSeconds(Math.max(0, Math.floor((Date.now() - startMs) / 1000)));
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerEnabled, submitted, timerSession]);

  useEffect(() => {
    if (
      timerEnabled &&
      !submitted &&
      visibleQuestions.length > 0 &&
      elapsedSeconds >= timerLimitSeconds
    ) {
      submitQuiz(true);
    }
  }, [
    timerEnabled,
    submitted,
    visibleQuestions.length,
    elapsedSeconds,
    timerLimitSeconds,
    submitQuiz,
  ]);

  const handleSelect = (questionId: string, optionId: string) => {
    if (submitted) return;
    setSelectedOptionIds((prev) => ({ ...prev, [questionId]: optionId }));
  };

  const handleSubmit = () => submitQuiz(false);

  const handleReset = (reshuffle = false) => {
    setSelectedOptionIds({});
    setSubmitted(false);
    setTimedOut(false);
    setShowIncorrectOnly(false);
    setElapsedSeconds(0);
    setTimerSession((prev) => prev + 1);
    if (reshuffle) {
      setShuffleSeed((prev) => prev + 17);
    }
  };

  const displayedList = useMemo(() => {
    if (!submitted || !showIncorrectOnly) return visibleQuestions;
    const incorrectSet = new Set(
      evaluation.details.filter((d) => !d.isCorrect).map((d) => d.questionId),
    );
    return visibleQuestions.filter((q) => incorrectSet.has(q.id));
  }, [submitted, showIncorrectOnly, visibleQuestions, evaluation.details]);

  const formattedClock = `${String(Math.floor(remainingSeconds / 60)).padStart(2, "0")}:${String(
    remainingSeconds % 60,
  ).padStart(2, "0")}`;
  const formattedElapsed = `${String(Math.floor(elapsedSeconds / 60)).padStart(2, "0")}:${String(
    elapsedSeconds % 60,
  ).padStart(2, "0")}`;

  return (
    <div className="space-y-5" data-testid={`quiz-engine-${quizId}`}>
      <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-[var(--text-primary)]">
              {title}
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Supplementary self-assessment ({visibleQuestions.length} question
              {visibleQuestions.length === 1 ? "" : "s"} shown · Answered{" "}
              {answeredCount}/{visibleQuestions.length}). Scores stay local in
              browser storage and do not predict or represent official VNSGU
              grades.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setShuffleEnabled((prev) => !prev);
                setShuffleSeed((prev) => prev + 17);
                setSelectedOptionIds({});
                setSubmitted(false);
              }}
              aria-pressed={shuffleEnabled}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                shuffleEnabled
                  ? "border-sky-600 bg-sky-600/15 text-sky-900 dark:text-sky-200"
                  : "border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)]"
              }`}
            >
              <Shuffle className="h-3.5 w-3.5" />
              {shuffleEnabled ? "Shuffled Options On" : "Shuffle Options"}
            </button>

            <button
              type="button"
              data-testid="quiz-timer-toggle"
              onClick={() => {
                setTimerEnabled((prev) => !prev);
                setElapsedSeconds(0);
                setTimerSession((prev) => prev + 1);
                setTimedOut(false);
              }}
              aria-pressed={timerEnabled}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                timerEnabled
                  ? "border-amber-600 bg-amber-600/15 text-amber-900 dark:text-amber-200"
                  : "border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)]"
              }`}
            >
              <Clock className="h-3.5 w-3.5" />
              {timerEnabled
                ? `Time Left: ${formattedClock}`
                : "Optional Timer Off"}
            </button>

            {timerEnabled && !submitted && (
              <label className="inline-flex items-center gap-1 text-xs text-[var(--text-secondary)]">
                <span className="sr-only">Timer limit</span>
                <select
                  value={timerPresetMinutes}
                  onChange={(e) => {
                    setTimerPresetMinutes(e.target.value);
                    setElapsedSeconds(0);
                    setTimerSession((prev) => prev + 1);
                    setTimedOut(false);
                  }}
                  aria-label="Select countdown timer duration"
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1.5 text-xs text-[var(--text-primary)]"
                >
                  <option value="auto">
                    Auto ({Math.max(1, visibleQuestions.length)} min)
                  </option>
                  <option value="5">5 min</option>
                  <option value="15">15 min</option>
                  <option value="30">30 min</option>
                </select>
              </label>
            )}

            <button
              type="button"
              onClick={() => handleReset(shuffleEnabled)}
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 border-t border-[var(--border-subtle)] pt-3 text-xs">
          <span className="inline-flex items-center gap-1 font-semibold text-[var(--text-muted)]">
            <Filter className="h-3.5 w-3.5" /> Filters:
          </span>

          {(allowMixedControls || mode === "mixed") && (
            <label className="font-medium text-[var(--text-secondary)]">
              Unit:{" "}
              <select
                value={unitFilter}
                onChange={(e) => {
                  setUnitFilter(e.target.value);
                  setTopicFilter("all");
                  handleReset(false);
                }}
                aria-label="Filter quiz questions by unit"
                className="ml-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-xs text-[var(--text-primary)]"
              >
                <option value="all">All Units (1–4)</option>
                <option value="1">Unit 1 Only</option>
                <option value="2">Unit 2 Only</option>
                <option value="3">Unit 3 Only</option>
                <option value="4">Unit 4 Only</option>
              </select>
            </label>
          )}

          <label className="font-medium text-[var(--text-secondary)]">
            Count:{" "}
            <select
              value={questionCount}
              onChange={(e) => {
                setQuestionCount(e.target.value);
                handleReset(false);
              }}
              aria-label={
                allowMixedControls || mode === "mixed"
                  ? "Select mixed quiz question count"
                  : "Select quiz question count"
              }
              className="ml-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-xs text-[var(--text-primary)]"
            >
              <option value="10">10 Questions</option>
              <option value="20">20 Questions</option>
              <option value="40">40 Questions</option>
              {(allowMixedControls || mode === "mixed") && (
                <option value="60">60 Questions</option>
              )}
              <option value="all">All Matching ({questions.length})</option>
            </select>
          </label>

          <label className="font-medium text-[var(--text-secondary)]">
            Topic:{" "}
            <select
              value={topicFilter}
              onChange={(e) => {
                setTopicFilter(e.target.value);
                handleReset(false);
              }}
              aria-label="Filter quiz questions by topic group"
              className="ml-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-xs text-[var(--text-primary)]"
            >
              <option value="all">All Topics</option>
              {availableTopics.map((t) => (
                <option key={t} value={t}>
                  Topic {t}
                </option>
              ))}
            </select>
          </label>

          <label className="font-medium text-[var(--text-secondary)]">
            Difficulty:{" "}
            <select
              value={difficultyFilter}
              onChange={(e) => {
                setDifficultyFilter(e.target.value);
                handleReset(false);
              }}
              className="ml-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-xs text-[var(--text-primary)]"
              aria-label="Filter quiz questions by difficulty"
            >
              <option value="all">All ({questions.length})</option>
              <option value="foundational">Foundational</option>
              <option value="applied">Applied</option>
              <option value="analytical">Analytical</option>
            </select>
          </label>
        </div>
      </div>

      {submitted && (
        <div
          role="status"
          data-testid="quiz-result-banner"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--accent-primary)]/40 bg-[var(--accent-soft)]/40 p-4"
        >
          <div className="flex items-center gap-3">
            <Award className="h-7 w-7 text-[var(--accent-primary)]" />
            <div>
              <p className="text-base font-bold text-[var(--text-primary)]">
                Score: {evaluation.score} / {evaluation.total} (
                {evaluation.percentage}%)
                {timerEnabled ? ` · Elapsed: ${formattedElapsed}` : ""}
                {timedOut ? " · Time Expired — Auto-Submitted" : ""}
              </p>
              <p className="text-xs text-[var(--text-secondary)]">
                {!isFilteredPractice || mode === "mixed"
                  ? "Saved to browser-local My Learning analytics & quiz history."
                  : "Filtered unit subset practice (set filters to 'All' to update the official unit quiz score)."}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {evaluation.score < evaluation.total && (
              <button
                type="button"
                onClick={() => setShowIncorrectOnly((prev) => !prev)}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)]"
              >
                {showIncorrectOnly
                  ? `Show All (${visibleQuestions.length})`
                  : `Review Incorrect (${evaluation.total - evaluation.score})`}
              </button>
            )}
            <button
              type="button"
              onClick={() => handleReset(true)}
              className="rounded-lg bg-sky-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-sky-800"
            >
              Retake Quiz
            </button>
          </div>
        </div>
      )}

      {visibleQuestions.length === 0 ? (
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-center text-sm text-[var(--text-muted)]">
          No questions match the selected Unit/Topic/Difficulty filters. Reset
          filters to continue practicing.
        </div>
      ) : (
        <ol className="space-y-4">
          {displayedList.map((q, qIdx) => {
            const displayOptions = getDisplayOptions(
              q,
              shuffleEnabled,
              shuffleSeed,
            );
            const selectedId = selectedOptionIds[q.id];
            const correctId = getCanonicalOptionId(q.id, q.correctIndex);
            const isCorrect = selectedId === correctId;
            const displayedCorrectPos = displayOptions.findIndex(
              (o) => o.optionId === correctId,
            );
            const correctLetter = String.fromCharCode(65 + displayedCorrectPos);

            return (
              <li
                key={q.id}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                  <span className="font-mono font-semibold text-[var(--accent-primary)]">
                    Q{qIdx + 1} · {q.id}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-[var(--bg-surface-muted)] px-2 py-0.5">
                      Unit {q.unit} · Syllabus {q.subtopicId}
                    </span>
                    <span className="rounded bg-[var(--bg-surface-muted)] px-2 py-0.5 capitalize">
                      {q.difficulty}
                    </span>
                  </div>
                </div>

                <p className="mt-2 text-sm font-semibold text-[var(--text-primary)]">
                  {q.prompt}
                </p>

                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {displayOptions.map((opt, dispIdx) => {
                    const chosen = selectedId === opt.optionId;
                    const optionIsCorrect = opt.optionId === correctId;
                    let stateStyle =
                      "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)]";
                    if (submitted) {
                      if (optionIsCorrect) {
                        stateStyle =
                          "border-emerald-600 bg-emerald-600/15 text-emerald-900 dark:text-emerald-200 font-medium";
                      } else if (chosen && !optionIsCorrect) {
                        stateStyle =
                          "border-rose-600 bg-rose-600/15 text-rose-900 dark:text-rose-200";
                      }
                    } else if (chosen) {
                      stateStyle =
                        "border-[var(--accent-primary)] bg-[var(--accent-soft)]/50 text-[var(--text-primary)] font-medium";
                    }

                    return (
                      <button
                        key={opt.optionId}
                        type="button"
                        onClick={() => handleSelect(q.id, opt.optionId)}
                        disabled={submitted}
                        className={`flex items-start gap-2 rounded-lg border p-2.5 text-left text-xs transition ${stateStyle}`}
                      >
                        <span className="font-mono font-bold">
                          {String.fromCharCode(65 + dispIdx)}.
                        </span>
                        <span>{opt.text}</span>
                      </button>
                    );
                  })}
                </div>

                {submitted && (
                  <div className="mt-3 flex items-start gap-2 rounded-lg bg-[var(--bg-surface-muted)] p-3 text-xs">
                    {isCorrect ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    ) : (
                      <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                    )}
                    <div>
                      <p className="font-semibold text-[var(--text-primary)]">
                        {isCorrect
                          ? "Correct"
                          : `Incorrect — Correct Answer: ${correctLetter}`}
                      </p>
                      <p className="mt-0.5 text-[var(--text-secondary)]">
                        {q.explanation}
                      </p>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}

      {!submitted && visibleQuestions.length > 0 && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleSubmit}
            data-testid="submit-quiz-btn"
            className="rounded-xl bg-sky-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-sky-800"
          >
            Submit & Check Answers ({answeredCount}/{visibleQuestions.length})
          </button>
        </div>
      )}
    </div>
  );
}
