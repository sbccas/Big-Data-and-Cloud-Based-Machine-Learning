import React from "react";
import { FlaskConical, Info } from "lucide-react";

interface InteractiveLabShellProps {
  labId: string;
  title: string;
  subtopics: string[];
  simulationNotice: string;
  objectives: string[];
  children: React.ReactNode;
}

export function InteractiveLabShell({
  labId,
  title,
  subtopics,
  simulationNotice,
  objectives,
  children,
}: InteractiveLabShellProps) {
  return (
    <section
      className="space-y-5"
      aria-labelledby={`lab-heading-${labId}`}
      data-testid={`lab-shell-${labId}`}
    >
      <header className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-sm">
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2.5 py-1 text-[var(--accent-primary)]">
            <FlaskConical className="h-3.5 w-3.5" />
            {labId} Interactive Simulation
          </span>
          {subtopics.map((s) => (
            <span
              key={s}
              className="rounded-full border border-[var(--border-subtle)] px-2.5 py-0.5 text-[var(--text-secondary)]"
            >
              Syllabus {s}
            </span>
          ))}
        </div>

        <h1
          id={`lab-heading-${labId}`}
          className="mt-2 text-2xl font-bold text-[var(--text-primary)]"
        >
          {title}
        </h1>

        <div
          role="note"
          className="mt-3 flex items-start gap-2.5 rounded-lg border border-[var(--warn-border)]/50 bg-[var(--warn-bg)] px-3.5 py-2.5 text-xs text-[var(--warn-text)]"
        >
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{simulationNotice}</p>
        </div>

        <ul className="mt-3 grid gap-1.5 text-sm text-[var(--text-secondary)] sm:grid-cols-2">
          {objectives.map((obj) => (
            <li key={obj} className="flex items-start gap-2">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent-primary)]" />
              <span>{obj}</span>
            </li>
          ))}
        </ul>
      </header>

      {children}
    </section>
  );
}
