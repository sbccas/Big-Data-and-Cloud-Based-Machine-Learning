import { useEffect, useState } from "react";
import { CheckCircle2, Circle } from "lucide-react";
import { loadProgress, toggleItemCompletion } from "../../lib/progress";

interface LessonCompleteButtonProps {
  lessonId: string;
}

export function LessonCompleteButton({ lessonId }: LessonCompleteButtonProps) {
  const [completed, setCompleted] = useState(false);

  useEffect(() => {
    const { state } = loadProgress();
    setCompleted(state.completedLessons.includes(lessonId));
  }, [lessonId]);

  const handleToggle = () => {
    const next = toggleItemCompletion("completedLessons", lessonId);
    setCompleted(next.completedLessons.includes(lessonId));
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      data-testid={`lesson-complete-${lessonId}`}
      className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold transition ${
        completed
          ? "border-emerald-600 bg-emerald-600/15 text-emerald-800 dark:text-emerald-200"
          : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)]"
      }`}
    >
      {completed ? (
        <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
      ) : (
        <Circle className="h-4 w-4 text-[var(--text-muted)]" />
      )}
      <span>
        {completed
          ? "Completed (Browser-Local Self-Study)"
          : "Mark Lesson Complete"}
      </span>
    </button>
  );
}
