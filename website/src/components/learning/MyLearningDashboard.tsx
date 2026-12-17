import React, { useEffect, useState } from "react";
import {
  Award,
  BookOpen,
  CheckCircle2,
  Compass,
  Download,
  FlaskConical,
  AlertTriangle,
  Printer,
  RotateCcw,
  Upload,
} from "lucide-react";
import {
  computePassportBadges,
  createEmptyProgress,
  exportProgressJson,
  importProgressJson,
  loadProgress,
  resetProgress,
  setLocalDisplayName,
  toggleItemCompletion,
  type ProgressCategory,
  type ProgressState,
} from "../../lib/progress";
import { ALL_MISSIONS } from "../../data/missions";
import { withBase } from "../../lib/paths";

interface ItemMeta {
  id: string;
  title: string;
  href: string;
}

interface MyLearningDashboardProps {
  lessons: ItemMeta[];
  labs: ItemMeta[];
  practicals: ItemMeta[];
  notebooks: ItemMeta[];
  miniProjects: ItemMeta[];
}

export function MyLearningDashboard({
  lessons,
  labs,
  practicals,
  notebooks,
  miniProjects,
}: MyLearningDashboardProps) {
  const [progress, setProgress] = useState<ProgressState>(createEmptyProgress);
  const [recovered, setRecovered] = useState<boolean>(false);
  const [migratedV1, setMigratedV1] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string>("");
  const [showReportPreview, setShowReportPreview] = useState<boolean>(false);

  useEffect(() => {
    const res = loadProgress();
    setProgress(res.state);
    setRecovered(res.recoveredFromCorruption);
    setMigratedV1(Boolean(res.migratedFromV1));
  }, []);

  const badges = computePassportBadges(progress);
  const earnedCount = badges.filter((b) => b.earned).length;
  const quiz1 = progress.quizAttempts["unit-1-quiz"];
  const quiz2 = progress.quizAttempts["unit-2-quiz"];
  const quiz3 = progress.quizAttempts["unit-3-quiz"];
  const quiz4 = progress.quizAttempts["unit-4-quiz"];
  const mixedQuiz = progress.quizAttempts["mixed-full-syllabus"];

  const unitSummaries = [1, 2, 3, 4].map((u) => {
    const uLessons = lessons.filter((l) => l.id.startsWith(`${u}.`));
    const doneL = uLessons.filter((l) =>
      progress.completedLessons.includes(l.id),
    ).length;
    const uLabs = labs.filter((lab) => {
      const n = Number(lab.id.replace("L", ""));
      return n >= (u - 1) * 3 + 1 && n <= u * 3;
    });
    const doneLabs = uLabs.filter((lab) =>
      progress.completedLabs.includes(lab.id),
    ).length;
    const qAttempt = progress.quizAttempts[`unit-${u}-quiz`];
    const totalItems = uLessons.length + uLabs.length + 1;
    const doneItems =
      doneL + doneLabs + (qAttempt && qAttempt.percentage >= 70 ? 1 : 0);
    return {
      unit: u,
      doneLessons: doneL,
      totalLessons: uLessons.length,
      doneLabs,
      totalLabs: uLabs.length,
      quizPct: qAttempt?.percentage ?? null,
      percent: totalItems > 0 ? Math.round((doneItems / totalItems) * 100) : 0,
    };
  });

  const nextLesson = lessons.find(
    (l) => !progress.completedLessons.includes(l.id),
  );
  const nextLab = labs.find((l) => !progress.completedLabs.includes(l.id));
  const weakSubtopics = [
    ...new Set(
      (progress.quizHistory ?? []).flatMap((a) => a.incorrectSubtopics ?? []),
    ),
  ].slice(0, 6);

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = setLocalDisplayName(e.target.value);
    setProgress(next);
  };

  const handleToggle = (category: ProgressCategory, id: string) => {
    const updated = toggleItemCompletion(category, id);
    setProgress(updated);
  };

  const handleExport = () => {
    const json = exportProgressJson();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "cloudml-lab-progress.json";
    a.click();
    URL.revokeObjectURL(url);
    setStatusMessage("Exported local progress JSON.");
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = importProgressJson(text);
    if (res.ok) {
      setProgress(res.state);
      setRecovered(false);
      setStatusMessage("Imported progress JSON successfully.");
    } else {
      setStatusMessage(res.error);
    }
    e.target.value = "";
  };

  const handleReset = () => {
    const fresh = resetProgress();
    setProgress(fresh);
    setRecovered(false);
    setStatusMessage("Local self-study progress reset.");
  };

  return (
    <div className="space-y-6" data-testid="my-learning-dashboard">
      <div
        role="note"
        className="flex items-start gap-2.5 rounded-xl border border-[var(--warn-border)]/50 bg-[var(--warn-bg)] p-4 text-xs text-[var(--warn-text)]"
      >
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
        <div>
          <p className="font-semibold">
            Browser-Local Self-Study Progress Only (Zero Personal Information)
          </p>
          <p className="mt-0.5">
            All lesson completion, interactive lab steps, quiz scores, and
            CloudML Developer Passport indicators are stored strictly in this
            browser&apos;s <code>localStorage</code>. External Python
            practicals, notebooks, Mini Projects 1–3, and Flagship Capstone runs
            are <strong>self-reported local execution checklists</strong>
            —clicking a download button does not mark a practical complete. None
            of these metrics represent official VNSGU or SBCCAS certificates or
            grades.
          </p>
        </div>
      </div>

      {recovered && (
        <div
          role="status"
          data-testid="corruption-recovery-notice"
          className="rounded-xl border border-amber-500/50 bg-amber-500/10 p-3 text-xs font-medium text-amber-800 dark:text-amber-200"
        >
          Corrupted local progress data was detected and safely reset to a clean
          schema v2 state.
        </div>
      )}

      {migratedV1 && (
        <div
          role="status"
          className="rounded-xl border border-sky-500/40 bg-sky-500/10 p-3 text-xs font-medium text-sky-900 dark:text-sky-200"
        >
          Existing Schema v1 browser progress was migrated automatically to
          Schema v2 with all completed lessons, labs, and historical quiz scores
          preserved.
        </div>
      )}

      {statusMessage && (
        <div
          role="status"
          className="rounded-xl border border-[var(--accent-primary)]/40 bg-[var(--accent-soft)]/30 p-3 text-xs font-medium text-[var(--text-primary)]"
        >
          {statusMessage}
        </div>
      )}

      {/* Summary Stats */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
          <p className="text-xs font-medium text-[var(--text-muted)]">
            Lessons (U1–U4)
          </p>
          <p className="mt-1 text-2xl font-bold text-[var(--text-primary)]">
            {progress.completedLessons.length} / {lessons.length}
          </p>
        </div>
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
          <p className="text-xs font-medium text-[var(--text-muted)]">
            Labs (L01–L12)
          </p>
          <p className="mt-1 text-2xl font-bold text-[var(--text-primary)]">
            {progress.completedLabs.length} / {labs.length}
          </p>
        </div>
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
          <p className="text-xs font-medium text-[var(--text-muted)]">
            Unit 1 &amp; 2 Quizzes
          </p>
          <p className="mt-1 text-lg font-bold text-[var(--text-primary)]">
            U1: {quiz1 ? `${quiz1.percentage}%` : "—"} · U2:{" "}
            {quiz2 ? `${quiz2.percentage}%` : "—"}
          </p>
        </div>
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
          <p className="text-xs font-medium text-[var(--text-muted)]">
            Unit 3 &amp; 4 Quizzes
          </p>
          <p className="mt-1 text-lg font-bold text-[var(--text-primary)]">
            U3: {quiz3 ? `${quiz3.percentage}%` : "—"} · U4:{" "}
            {quiz4 ? `${quiz4.percentage}%` : "—"}
          </p>
        </div>
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
          <p className="text-xs font-medium text-[var(--text-muted)]">
            Projects &amp; Capstone
          </p>
          <p className="mt-1 text-2xl font-bold text-[var(--text-primary)]">
            {progress.completedMiniProjects.length} / {miniProjects.length}
          </p>
        </div>
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
          <p className="text-xs font-medium text-[var(--text-muted)]">
            Passport 2.0
          </p>
          <p className="mt-1 text-2xl font-bold text-[var(--text-primary)]">
            {earnedCount} / {badges.length}
          </p>
        </div>
      </div>

      {/* Unit-wise Progress Analytics & Study Recommendation */}
      <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Compass className="h-5 w-5 text-[var(--accent-primary)]" />
            <h2 className="text-lg font-bold text-[var(--text-primary)]">
              Self-Study Analytics &amp; Next Recommended Step
            </h2>
          </div>
          <span className="text-xs text-[var(--text-muted)]">
            Mixed Full-Syllabus Quiz:{" "}
            {mixedQuiz
              ? `${mixedQuiz.score}/${mixedQuiz.total} (${mixedQuiz.percentage}%)`
              : "Not attempted"}
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {unitSummaries.map((u) => (
            <div
              key={u.unit}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/50 p-3.5"
            >
              <div className="flex items-center justify-between text-xs font-bold text-[var(--text-primary)]">
                <span>Unit {u.unit}</span>
                <span>{u.percent}%</span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[var(--border-subtle)]">
                <div
                  className="h-full bg-sky-700 transition-all"
                  style={{ width: `${u.percent}%` }}
                />
              </div>
              <p className="mt-2 text-[11px] text-[var(--text-secondary)]">
                Lessons: {u.doneLessons}/{u.totalLessons} · Labs: {u.doneLabs}/
                {u.totalLabs} · Quiz:{" "}
                {u.quizPct !== null ? `${u.quizPct}%` : "—"}
              </p>
            </div>
          ))}
        </div>

        <div className="grid gap-3 md:grid-cols-2 text-xs">
          <div className="rounded-lg border border-[var(--border-subtle)] p-3.5">
            <p className="font-bold text-[var(--text-primary)]">
              Recommended Next Activity
            </p>
            <p className="mt-1 text-[var(--text-secondary)]">
              {nextLesson ? (
                <>
                  Next unread lesson:{" "}
                  <a
                    href={withBase(nextLesson.href)}
                    className="font-semibold text-[var(--accent-primary)] hover:underline"
                  >
                    {nextLesson.title} →
                  </a>
                </>
              ) : nextLab ? (
                <>
                  Next interactive lab:{" "}
                  <a
                    href={withBase(nextLab.href)}
                    className="font-semibold text-[var(--accent-primary)] hover:underline"
                  >
                    {nextLab.id}: {nextLab.title} →
                  </a>
                </>
              ) : (
                <>
                  All 16 lessons and 12 labs completed! Challenge yourself with
                  a{" "}
                  <a
                    href={withBase("exam-preparation/")}
                    className="font-semibold text-[var(--accent-primary)] hover:underline"
                  >
                    40-Question Mixed-Unit Mock Quiz →
                  </a>
                </>
              )}
            </p>
          </div>
          <div className="rounded-lg border border-[var(--border-subtle)] p-3.5">
            <p className="font-bold text-[var(--text-primary)]">
              Topics Requiring Revision (From Quiz History)
            </p>
            <p className="mt-1 text-[var(--text-secondary)]">
              {weakSubtopics.length > 0
                ? `Review syllabus subtopics: ${weakSubtopics.join(", ")}.`
                : "No missed quiz subtopics logged yet — attempt unit or mixed quizzes to identify weak spots automatically."}
            </p>
          </div>
        </div>
      </section>

      {/* CloudML Developer Passport */}
      <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
        <div className="flex items-center gap-2">
          <Award className="h-5 w-5 text-[var(--accent-primary)]" />
          <h2 className="text-lg font-bold text-[var(--text-primary)]">
            CloudML Developer Passport (Units 1–4 Self-Study Indicators)
          </h2>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {badges.map((badge) => (
            <div
              key={badge.id}
              className={`rounded-lg border p-3.5 ${
                badge.earned
                  ? "border-emerald-500/60 bg-emerald-500/10"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/60 opacity-85"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[var(--text-primary)]">
                  U{badge.unit} · {badge.title}
                </span>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                    badge.earned
                      ? "bg-emerald-600 text-white"
                      : "bg-[var(--bg-surface)] text-[var(--text-muted)]"
                  }`}
                >
                  {badge.earned ? "Earned" : "Locked"}
                </span>
              </div>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                {badge.description}
              </p>
              <p className="mt-1.5 text-[11px] font-medium text-[var(--text-muted)]">
                Criteria: {badge.requirement}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Learning Missions M1-M12 */}
      <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
        <h2 className="text-lg font-bold text-[var(--text-primary)]">
          Learning Missions (M1–M12)
        </h2>
        <div className="mt-3 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {ALL_MISSIONS.map((m) => {
            const doneLessons = m.linkedLessonIds.every((id) =>
              progress.completedLessons.includes(id),
            );
            const doneLabs = m.linkedLabIds.every((id) =>
              progress.completedLabs.includes(id),
            );
            const complete = doneLessons && doneLabs;
            return (
              <div
                key={m.id}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/50 p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[var(--accent-primary)]">
                    {m.id} · Unit {m.unit}
                  </span>
                  <span className="text-xs font-semibold text-[var(--text-muted)]">
                    {complete ? "Completed" : "In Progress"}
                  </span>
                </div>
                <h3 className="mt-1 text-sm font-bold text-[var(--text-primary)]">
                  {m.title}
                </h3>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  {m.objective}
                </p>
                <ul className="mt-2 space-y-1 text-xs text-[var(--text-muted)]">
                  {m.checklist.map((c) => (
                    <li key={c}>• {c}</li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </section>

      {/* Interactive Checklists */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
          <div className="flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
            <BookOpen className="h-4 w-4 text-[var(--accent-primary)]" />
            <span>Browser-Local Lessons &amp; Interactive Labs</span>
          </div>
          <ul className="mt-3 max-h-72 space-y-2 overflow-y-auto pr-1 text-xs">
            {lessons.map((lesson) => {
              const checked = progress.completedLessons.includes(lesson.id);
              return (
                <li
                  key={lesson.id}
                  className="flex items-center justify-between gap-2"
                >
                  <label className="flex cursor-pointer items-center gap-2 text-[var(--text-secondary)]">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        handleToggle("completedLessons", lesson.id)
                      }
                      className="h-4 w-4 accent-[var(--accent-primary)]"
                    />
                    <span>{lesson.title}</span>
                  </label>
                  <a
                    href={withBase(lesson.href)}
                    className="font-semibold text-[var(--accent-primary)] hover:underline"
                  >
                    Open
                  </a>
                </li>
              );
            })}
            {labs.map((lab) => {
              const checked = progress.completedLabs.includes(lab.id);
              return (
                <li
                  key={lab.id}
                  className="flex items-center justify-between gap-2"
                >
                  <label className="flex cursor-pointer items-center gap-2 text-[var(--text-secondary)]">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => handleToggle("completedLabs", lab.id)}
                      className="h-4 w-4 accent-[var(--accent-primary)]"
                    />
                    <span className="inline-flex items-center gap-1">
                      <FlaskConical className="h-3.5 w-3.5 text-[var(--accent-secondary)]" />
                      {lab.id}: {lab.title}
                    </span>
                  </label>
                  <a
                    href={withBase(lab.href)}
                    className="font-semibold text-[var(--accent-primary)] hover:underline"
                  >
                    Launch
                  </a>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
          <div className="flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
            <CheckCircle2 className="h-4 w-4 text-[var(--accent-secondary)]" />
            <span>
              External Python Practicals, Notebooks &amp; Projects
              (Self-Reported)
            </span>
          </div>
          <p className="mt-1 text-[11px] text-[var(--text-muted)]">
            Check items only after running them locally in Python/Jupyter/Colab.
          </p>
          <ul className="mt-3 max-h-64 space-y-2 overflow-y-auto pr-1 text-xs">
            {miniProjects.map((mp) => {
              const checked = progress.completedMiniProjects.includes(mp.id);
              return (
                <li
                  key={mp.id}
                  className="flex items-center justify-between gap-2 font-medium"
                >
                  <label className="flex cursor-pointer items-center gap-2 text-[var(--text-primary)]">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        handleToggle("completedMiniProjects", mp.id)
                      }
                      className="h-4 w-4 accent-[var(--accent-primary)]"
                    />
                    <span>[Self-Reported] {mp.title}</span>
                  </label>
                  <a
                    href={withBase(mp.href)}
                    className="font-semibold text-[var(--accent-primary)] hover:underline"
                  >
                    View
                  </a>
                </li>
              );
            })}
            {practicals.map((p) => {
              const checked = progress.completedPracticals.includes(p.id);
              return (
                <li
                  key={p.id}
                  className="flex items-center justify-between gap-2"
                >
                  <label className="flex cursor-pointer items-center gap-2 text-[var(--text-secondary)]">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => handleToggle("completedPracticals", p.id)}
                      className="h-4 w-4 accent-[var(--accent-primary)]"
                    />
                    <span>[Self-Reported] {p.title}</span>
                  </label>
                </li>
              );
            })}
            {notebooks.map((nb) => {
              const checked = progress.completedNotebooks.includes(nb.id);
              return (
                <li
                  key={nb.id}
                  className="flex items-center justify-between gap-2"
                >
                  <label className="flex cursor-pointer items-center gap-2 text-[var(--text-secondary)]">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => handleToggle("completedNotebooks", nb.id)}
                      className="h-4 w-4 accent-[var(--accent-primary)]"
                    />
                    <span>[Self-Reported] Notebook: {nb.title}</span>
                  </label>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      {/* Export / Import / Print / Reset */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 print:hidden">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowReportPreview((p) => !p)}
            data-testid="toggle-print-report-btn"
            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-800"
          >
            <Printer className="h-3.5 w-3.5" />
            {showReportPreview
              ? "Hide Printable Report"
              : "Prepare Printable Study Report"}
          </button>

          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:opacity-90"
          >
            <Download className="h-3.5 w-3.5" />
            Export Progress JSON
          </button>

          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:opacity-90">
            <Upload className="h-3.5 w-3.5" />
            <span>Import Progress JSON</span>
            <input
              type="file"
              accept="application/json"
              onChange={handleImport}
              className="sr-only"
            />
          </label>
        </div>

        <button
          type="button"
          onClick={handleReset}
          className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-500/10 dark:text-rose-300"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset All Progress
        </button>
      </div>

      {/* Printable Self-Study Progress Report */}
      {showReportPreview && (
        <section
          data-testid="printable-study-report"
          className="rounded-xl border-2 border-sky-700/40 bg-[var(--bg-surface)] p-6 space-y-4"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-subtle)] pb-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                Self-study progress report — not an official academic transcript
                or certificate.
              </p>
              <h2 className="mt-1 text-xl font-bold text-[var(--text-primary)]">
                CloudML Lab Self-Study Summary Report (Subject 603)
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Generated locally on {new Date().toLocaleDateString()} · Browser
                LocalStorage Schema v{progress.version} (Never uploaded or
                transmitted)
              </p>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-800 print:hidden"
            >
              <Printer className="h-3.5 w-3.5" /> Print / Save PDF
            </button>
          </div>

          <div className="print:hidden">
            <label className="block text-xs font-semibold text-[var(--text-secondary)]">
              Optional Local Learner Name (stored strictly in this browser;
              leave blank if preferred):
              <input
                type="text"
                maxLength={60}
                value={progress.localDisplayName ?? ""}
                onChange={handleNameChange}
                placeholder="Optional display label for printed page"
                className="mt-1 block w-full max-w-sm rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
              />
            </label>
          </div>

          {progress.localDisplayName && (
            <p className="text-xs text-[var(--text-primary)]">
              <strong>Local Self-Study Label:</strong>{" "}
              {progress.localDisplayName}
            </p>
          )}

          <div className="grid gap-3 sm:grid-cols-4 text-xs">
            {unitSummaries.map((u) => (
              <div
                key={u.unit}
                className="rounded-lg border border-[var(--border-subtle)] p-3"
              >
                <p className="font-bold text-[var(--text-primary)]">
                  Unit {u.unit} ({u.percent}%)
                </p>
                <p className="mt-1 text-[var(--text-secondary)]">
                  Lessons: {u.doneLessons}/{u.totalLessons}
                  <br />
                  Labs: {u.doneLabs}/{u.totalLabs}
                  <br />
                  Unit Quiz:{" "}
                  {u.quizPct !== null ? `${u.quizPct}%` : "Not taken"}
                </p>
              </div>
            ))}
          </div>

          <div className="text-xs space-y-1 text-[var(--text-secondary)]">
            <p>
              <strong>Self-Reported External Work:</strong>{" "}
              {progress.completedPracticals.length} / {practicals.length}{" "}
              Practicals · {progress.completedNotebooks.length} /{" "}
              {notebooks.length} Notebooks ·{" "}
              {progress.completedMiniProjects.length} / {miniProjects.length}{" "}
              Projects &amp; Capstone
            </p>
            <p>
              <strong>
                Passport 2.0 Milestones Earned ({earnedCount} / {badges.length}
                ):
              </strong>{" "}
              {earnedCount > 0
                ? badges
                    .filter((b) => b.earned)
                    .map((b) => b.title)
                    .join(", ")
                : "None unlocked yet."}
            </p>
          </div>
        </section>
      )}
    </div>
  );
}
