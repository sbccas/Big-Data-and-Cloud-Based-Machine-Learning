import React, { useEffect, useState } from "react";
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  RotateCcw,
  CheckCircle2,
  HelpCircle,
} from "lucide-react";

export interface LabStep {
  id: string;
  title: string;
  explanation: string;
  codeLines: string[];
  activeLine: number;
  output: string;
  challenge?: {
    prompt: string;
    options: string[];
    correctIndex: number;
    feedback: string;
  };
}

interface StepPlayerProps {
  labId: string;
  steps: LabStep[];
  currentStepIndex: number;
  onStepChange: (index: number) => void;
  onReset: () => void;
  onComplete: () => void;
  isCompleted: boolean;
}

export function StepPlayer({
  labId,
  steps,
  currentStepIndex,
  onStepChange,
  onReset,
  onComplete,
  isCompleted,
}: StepPlayerProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState<number>(1);
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);

  const safeIndex = Math.max(0, Math.min(steps.length - 1, currentStepIndex));
  const step = steps[safeIndex];
  const isLastStep = safeIndex === steps.length - 1;

  useEffect(() => {
    setSelectedChoice(null);
  }, [safeIndex, labId]);

  useEffect(() => {
    if (!isPlaying) return;
    if (isLastStep) {
      setIsPlaying(false);
      onComplete();
      return;
    }
    const delayMs = Math.round(1800 / speed);
    const timer = window.setTimeout(() => {
      onStepChange(safeIndex + 1);
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, [isPlaying, safeIndex, isLastStep, speed, onStepChange, onComplete]);

  useEffect(() => {
    if (isLastStep && !isCompleted) {
      onComplete();
    }
  }, [isLastStep, isCompleted, onComplete]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowRight" && safeIndex < steps.length - 1) {
      e.preventDefault();
      setIsPlaying(false);
      onStepChange(safeIndex + 1);
    } else if (e.key === "ArrowLeft" && safeIndex > 0) {
      e.preventDefault();
      setIsPlaying(false);
      onStepChange(safeIndex - 1);
    }
  };

  const handleReset = () => {
    setIsPlaying(false);
    setSelectedChoice(null);
    onReset();
  };

  return (
    <div
      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-sm"
      onKeyDown={handleKeyDown}
      tabIndex={0}
      aria-label={`${labId} step player controls`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-sky-800"
            aria-label={
              isPlaying ? "Pause playback" : "Start automatic playback"
            }
          >
            {isPlaying ? (
              <Pause className="h-4 w-4" />
            ) : (
              <Play className="h-4 w-4" />
            )}
            <span>
              {isPlaying ? "Pause" : safeIndex === 0 ? "Start" : "Play"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              onStepChange(Math.max(0, safeIndex - 1));
            }}
            disabled={safeIndex === 0}
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-2.5 py-1.5 text-sm font-medium text-[var(--text-primary)] disabled:opacity-45"
            aria-label="Previous step"
          >
            <SkipBack className="h-4 w-4" />
            <span>Prev</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              onStepChange(Math.min(steps.length - 1, safeIndex + 1));
            }}
            disabled={isLastStep}
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-2.5 py-1.5 text-sm font-medium text-[var(--text-primary)] disabled:opacity-45"
            aria-label="Next step"
          >
            <span>Next</span>
            <SkipForward className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2.5 py-1.5 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)]"
            aria-label="Reset simulation"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Reset</span>
          </button>
        </div>

        <div className="flex items-center gap-3 text-xs font-medium">
          <label className="flex items-center gap-1.5 text-[var(--text-secondary)]">
            <span>Speed:</span>
            <select
              value={speed}
              onChange={(e) => setSpeed(Number(e.target.value))}
              className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-[var(--text-primary)]"
              aria-label="Playback speed"
            >
              <option value={0.75}>0.75x</option>
              <option value={1}>1x</option>
              <option value={1.5}>1.5x</option>
            </select>
          </label>
          <span
            data-testid="step-counter"
            className="rounded-full bg-[var(--bg-surface-muted)] px-2.5 py-1 text-[var(--text-primary)]"
          >
            Step {safeIndex + 1} / {steps.length}
          </span>
          {isCompleted && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600/15 px-2.5 py-1 text-emerald-900 dark:text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Completed
            </span>
          )}
        </div>
      </div>

      {/* Step Explanation */}
      <div className="mt-4">
        <h3 className="text-base font-semibold text-[var(--text-primary)]">
          {step.title}
        </h3>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          {step.explanation}
        </p>
      </div>

      {/* Code Highlighting + Output */}
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div className="overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-code)]">
          <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-3 py-1.5 text-xs font-semibold text-[var(--text-secondary)]">
            Execution Trace
          </div>
          <pre
            tabIndex={0}
            aria-label="Execution trace code"
            className="overflow-x-auto p-3 text-xs leading-relaxed"
          >
            {step.codeLines.map((line, idx) => {
              const active = idx === step.activeLine;
              return (
                <div
                  key={idx}
                  className={`rounded px-2 py-0.5 ${
                    active
                      ? "bg-sky-500/20 font-semibold text-[var(--text-primary)] ring-1 ring-sky-500/40"
                      : "text-[var(--text-secondary)]"
                  }`}
                >
                  <span className="mr-3 inline-block w-4 select-none text-right text-[var(--text-muted)]">
                    {idx + 1}
                  </span>
                  <span>{line}</span>
                </div>
              );
            })}
          </pre>
        </div>

        <div className="overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-code)]">
          <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-3 py-1.5 text-xs font-semibold text-[var(--text-secondary)]">
            Simulated Output
          </div>
          <pre
            data-testid="step-output"
            className="whitespace-pre-wrap p-3 text-xs leading-relaxed text-[var(--text-primary)]"
          >
            {step.output}
          </pre>
        </div>
      </div>

      {/* Predict-the-Next-Step Challenge */}
      {step.challenge && (
        <div className="mt-4 rounded-lg border border-sky-500/30 bg-[var(--accent-soft)]/35 p-3.5">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
            <HelpCircle className="h-4 w-4 text-[var(--accent-primary)]" />
            <span>Predict the Next Step</span>
          </div>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            {step.challenge.prompt}
          </p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {step.challenge.options.map((opt, idx) => {
              const chosen = selectedChoice === idx;
              const isCorrect = idx === step.challenge?.correctIndex;
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setSelectedChoice(idx)}
                  className={`rounded-lg border px-3 py-1.5 text-left text-xs font-medium transition ${
                    chosen
                      ? isCorrect
                        ? "border-emerald-600 bg-emerald-600/15 text-emerald-800 dark:text-emerald-200"
                        : "border-rose-600 bg-rose-600/15 text-rose-800 dark:text-rose-200"
                      : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-muted)]"
                  }`}
                >
                  {opt}
                </button>
              );
            })}
          </div>
          {selectedChoice !== null && (
            <p className="mt-2 text-xs font-medium text-[var(--text-primary)]">
              {selectedChoice === step.challenge.correctIndex
                ? "Correct: "
                : "Review: "}
              {step.challenge.feedback}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
