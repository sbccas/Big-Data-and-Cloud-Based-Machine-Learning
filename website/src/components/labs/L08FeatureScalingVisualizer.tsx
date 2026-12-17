import { useCallback, useEffect, useMemo, useState } from "react";
import { Sliders, Scale, AlertCircle } from "lucide-react";
import { InteractiveLabShell } from "./InteractiveLabShell";
import { StepPlayer, type LabStep } from "./StepPlayer";
import { loadProgress, toggleItemCompletion } from "../../lib/progress";
import {
  standardizeFeatures,
  validateIrisFeatures,
  type IrisFixture,
} from "../../lib/irisInference";

interface L08Props {
  fixture: IrisFixture;
}

type ScalingScenario =
  "reuse_training" | "wrong_refit_single" | "zero_variance";

export function L08FeatureScalingVisualizer({ fixture }: L08Props) {
  const [features, setFeatures] = useState<number[]>([6.2, 2.8, 4.8, 1.8]);
  const [scenario, setScenario] = useState<ScalingScenario>("reuse_training");
  const [stepIndex, setStepIndex] = useState<number>(0);
  const [isCompleted, setIsCompleted] = useState<boolean>(false);

  useEffect(() => {
    const { state } = loadProgress();
    setIsCompleted(state.completedLabs.includes("L08"));
  }, []);

  const valErr = useMemo(() => validateIrisFeatures(features), [features]);

  const scalingResult = useMemo(() => {
    if (valErr) return null;
    const meanUsed =
      scenario === "wrong_refit_single"
        ? [...features]
        : fixture.preprocessing.mean;
    const scaleUsed =
      scenario === "wrong_refit_single"
        ? [1, 1, 1, 1]
        : scenario === "zero_variance"
          ? [
              0,
              fixture.preprocessing.scale[1],
              fixture.preprocessing.scale[2],
              fixture.preprocessing.scale[3],
            ]
          : fixture.preprocessing.scale;

    const scaled = standardizeFeatures(features, meanUsed, scaleUsed);
    return { meanUsed, scaleUsed, scaled };
  }, [features, fixture, scenario, valErr]);

  const steps: LabStep[] = useMemo(() => {
    const zText = scalingResult
      ? scalingResult.scaled.map((v) => v.toFixed(4)).join(", ")
      : "Invalid input";
    return [
      {
        id: "l08-s1",
        title: "1. Retrieve Training-Fitted Scaler Statistics",
        explanation:
          "During training on X_train (120 Iris rows), StandardScaler learns mean_ and population std scale_ (ddof=0).",
        codeLines: [
          `# Training mean_:  [${fixture.preprocessing.mean.map((v) => v.toFixed(4)).join(", ")}]`,
          `# Training scale_: [${fixture.preprocessing.scale.map((v) => v.toFixed(4)).join(", ")}]`,
        ],
        activeLine: 0,
        output: `Scenario active: ${scenario}\nmean_=${fixture.preprocessing.mean.map((v) => v.toFixed(3)).join(", ")}`,
      },
      {
        id: "l08-s2",
        title: "2. Apply z = (x - mean_) / safe_scale",
        explanation:
          scenario === "reuse_training"
            ? "Reuse frozen training statistics cleanly with transform(X_new)."
            : scenario === "wrong_refit_single"
              ? "BUG DEMONSTRATED: fit_transform(single_row) sets mean_=x and scale_=1, collapsing every input to [0,0,0,0]!"
              : "ZERO-VARIANCE GUARD: Scikit-learn sets scale_[0] = 0 -> 1.0 internally so (x - mean)/1.0 = 0.0 without NaN division by zero.",
        codeLines:
          scenario === "wrong_refit_single"
            ? [
                "z_wrong = StandardScaler().fit_transform(X_new)  # NEVER do this!",
                `# Output collapses to [${zText}]`,
              ]
            : [
                "z = (X_new - fitted_scaler.mean_) / np.where(fitted_scaler.scale_ == 0, 1.0, fitted_scaler.scale_)",
                `# Resulting standardized z = [${zText}]`,
              ],
        activeLine: 0,
        output: `Standardized z = [${zText}]`,
        challenge: {
          prompt:
            "Which value does Scikit-learn substitute when a training feature has zero variance (std == 0)?",
          options: [
            "1.0 internally so division avoids NaN/Inf",
            "0.0 forcing a ZeroDivisionError",
            "Drops the model weights to Null",
          ],
          correctIndex: 0,
          feedback:
            "Scikit-learn replaces zero entries in scale_ with 1.0 so (x - mean)/1.0 evaluates cleanly to finite values.",
        },
      },
      {
        id: "l08-s3",
        title: "3. Prevent Double Scaling in Pipeline",
        explanation:
          "If your saved .joblib file is already a Pipeline(StandardScaler + LogisticRegression), calling pipeline.predict(X_raw) transforms X_raw internally once.",
        codeLines: [
          "pipeline = joblib.load('iris_pipeline.joblib')",
          "pred = pipeline.predict(X_raw)  # Scales automatically ONCE inside pipeline",
        ],
        activeLine: 1,
        output: `Verified standardized feature vector ready: [${zText}]`,
      },
    ];
  }, [fixture, scenario, scalingResult]);

  const handleReset = useCallback(() => {
    setFeatures([6.2, 2.8, 4.8, 1.8]);
    setScenario("reuse_training");
    setStepIndex(0);
  }, []);

  const handleComplete = useCallback(() => {
    toggleItemCompletion("completedLabs", "L08", true);
    setIsCompleted(true);
  }, []);

  return (
    <InteractiveLabShell
      labId="L08"
      title="Feature Scaling Visualizer (StandardScaler Parity)"
      subtopics={["3.2.1", "3.2.2", "3.2.3", "3.4.2"]}
      simulationNotice="Uses genuine mathematical StandardScaler calculations verified against Python Scikit-learn weights exported in iris_model_fixture.json (ddof=0 convention)."
      objectives={[
        "Compute z = (x - mean_) / scale_ accurately using frozen training statistics",
        "Inspect why calling fit_transform() on new inference rows destroys predictions",
        "Understand Scikit-learn's zero-variance scale=0 -> 1.0 protection against NaN",
      ]}
    >
      <div className="grid gap-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 lg:grid-cols-3">
        <div>
          <label
            htmlFor="l08-scenario"
            className="block text-xs font-semibold text-[var(--text-muted)]"
          >
            Scaling Behavior Scenario
          </label>
          <select
            id="l08-scenario"
            aria-label="Scaling behavior scenario"
            value={scenario}
            onChange={(e) => setScenario(e.target.value as ScalingScenario)}
            className="mt-1.5 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-2 text-xs text-[var(--text-primary)]"
          >
            <option value="reuse_training">
              Correct: transform() with training mean_/scale_
            </option>
            <option value="wrong_refit_single">
              Mistake: fit_transform() on unseen single row
            </option>
            <option value="zero_variance">
              Edge Case: Feature 0 zero-variance guard
            </option>
          </select>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:col-span-2">
          {fixture.metadata.featureNames.map((fname, idx) => (
            <div
              key={fname}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/50 p-3"
            >
              <div className="flex justify-between text-xs">
                <label
                  htmlFor={`l08-f-${idx}`}
                  className="font-semibold text-[var(--text-primary)]"
                >
                  {fname}
                </label>
                <span className="font-mono font-bold text-[var(--accent-primary)]">
                  {features[idx].toFixed(1)} cm
                </span>
              </div>
              <input
                id={`l08-f-${idx}`}
                type="range"
                min={idx === 3 ? 0.1 : idx === 2 ? 1.0 : idx === 1 ? 2.0 : 4.0}
                max={idx === 3 ? 2.6 : idx === 2 ? 7.0 : idx === 1 ? 4.5 : 8.0}
                step={0.1}
                value={features[idx]}
                onChange={(e) => {
                  const next = [...features];
                  next[idx] = Number(e.target.value);
                  setFeatures(next);
                }}
                className="mt-2 w-full accent-[var(--accent-primary)]"
              />
            </div>
          ))}
        </div>
      </div>

      {valErr || !scalingResult ? (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-rose-500/60 bg-rose-500/10 p-4 text-sm"
        >
          <AlertCircle className="h-4 w-4" />
          <span>{valErr}</span>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
              <Scale className="h-4 w-4 text-[var(--accent-primary)]" />
              <span>Raw vs. Standardized Features (z-scores)</span>
            </div>
            <table className="mt-3 w-full text-left font-mono text-xs">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                  <th className="py-1.5">Feature</th>
                  <th className="py-1.5">Raw x</th>
                  <th className="py-1.5">mean_</th>
                  <th className="py-1.5">scale_</th>
                  <th className="py-1.5">Scaled z</th>
                </tr>
              </thead>
              <tbody>
                {fixture.metadata.featureNames.map((fname, idx) => (
                  <tr
                    key={fname}
                    className="border-b border-[var(--border-subtle)]/50"
                  >
                    <td className="py-1.5">{fname}</td>
                    <td className="py-1.5">{features[idx].toFixed(2)}</td>
                    <td className="py-1.5">
                      {scalingResult.meanUsed[idx].toFixed(3)}
                    </td>
                    <td className="py-1.5">
                      {scalingResult.scaleUsed[idx].toFixed(3)}
                    </td>
                    <td
                      className="py-1.5 font-bold text-[var(--accent-primary)]"
                      data-testid={`l08-z-${idx}`}
                    >
                      {scalingResult.scaled[idx].toFixed(4)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
              <Sliders className="h-4 w-4 text-[var(--accent-secondary)]" />
              <span>Visual Z-Score Magnitude (-3σ to +3σ)</span>
            </div>
            <div className="mt-3 space-y-3">
              {fixture.metadata.featureNames.map((fname, idx) => {
                const z = scalingResult.scaled[idx];
                const pct = Math.max(0, Math.min(100, ((z + 3) / 6) * 100));
                return (
                  <div key={fname}>
                    <div className="flex justify-between font-mono text-xs">
                      <span>{fname}</span>
                      <span>
                        {z >= 0 ? `+${z.toFixed(3)}` : z.toFixed(3)} σ
                      </span>
                    </div>
                    <div className="relative mt-1 h-2.5 w-full rounded-full bg-[var(--bg-surface-muted)]">
                      <div className="absolute top-0 bottom-0 left-1/2 w-0.5 bg-slate-400" />
                      <div
                        className="h-full rounded-full bg-sky-700"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <StepPlayer
        labId="L08"
        steps={steps}
        currentStepIndex={stepIndex}
        onStepChange={setStepIndex}
        onReset={handleReset}
        onComplete={handleComplete}
        isCompleted={isCompleted}
      />
    </InteractiveLabShell>
  );
}
