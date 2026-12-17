import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  SlidersHorizontal,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import { InteractiveLabShell } from "./InteractiveLabShell";
import { StepPlayer, type LabStep } from "./StepPlayer";
import { loadProgress, toggleItemCompletion } from "../../lib/progress";
import {
  predictIrisWithFixture,
  validateIrisFeatures,
  type IrisFixture,
} from "../../lib/irisInference";

interface L06PredictionExplorerProps {
  fixture: IrisFixture;
}

const FEATURE_META = [
  {
    key: "sepal_length_cm",
    label: "Sepal Length (cm)",
    min: 4.0,
    max: 8.0,
    step: 0.1,
  },
  {
    key: "sepal_width_cm",
    label: "Sepal Width (cm)",
    min: 2.0,
    max: 4.5,
    step: 0.1,
  },
  {
    key: "petal_length_cm",
    label: "Petal Length (cm)",
    min: 1.0,
    max: 7.0,
    step: 0.1,
  },
  {
    key: "petal_width_cm",
    label: "Petal Width (cm)",
    min: 0.1,
    max: 2.6,
    step: 0.1,
  },
];

export function L06PredictionExplorer({ fixture }: L06PredictionExplorerProps) {
  const [features, setFeatures] = useState<number[]>([5.1, 3.5, 1.4, 0.2]);
  const [selectedPreset, setSelectedPreset] = useState<string>("IRIS-01");
  const [stepIndex, setStepIndex] = useState<number>(0);
  const [isCompleted, setIsCompleted] = useState<boolean>(false);

  useEffect(() => {
    const { state } = loadProgress();
    setIsCompleted(state.completedLabs.includes("L06"));
  }, []);

  const validationError = useMemo(
    () => validateIrisFeatures(features),
    [features],
  );

  const prediction = useMemo(() => {
    if (validationError) return null;
    return predictIrisWithFixture(fixture, features);
  }, [fixture, features, validationError]);

  const handlePresetChange = (sampleId: string) => {
    setSelectedPreset(sampleId);
    const found = fixture.referenceCases.find((c) => c.sampleId === sampleId);
    if (found) {
      setFeatures([...found.input]);
    }
  };

  const handleFeatureChange = (idx: number, value: string) => {
    setSelectedPreset("custom");
    const num = Number(value);
    setFeatures((prev) => prev.map((v, i) => (i === idx ? num : v)));
  };

  const isUncertain = prediction ? prediction.maxProbability < 0.75 : false;

  const steps: LabStep[] = useMemo(() => {
    const formattedRaw = `[${features.map((f) => (Number.isFinite(f) ? f.toFixed(1) : "NaN")).join(", ")}]`;
    const formattedScaled = prediction
      ? `[${prediction.scaledFeatures.map((z) => z.toFixed(4)).join(", ")}]`
      : "Blocked by validation";
    const probText = prediction
      ? fixture.classifier.classes
          .map((c, idx) => `${c}: ${prediction.probabilities[idx].toFixed(4)}`)
          .join(", ")
      : "Invalid input";

    return [
      {
        id: "l06-s1",
        title: "1. Validate Input Schema, Order & Domain Bounds",
        explanation:
          "Ensure exactly 4 finite positive numeric features arranged in ['sepal_length_cm', 'sepal_width_cm', 'petal_length_cm', 'petal_width_cm'] order.",
        codeLines: [
          `X_raw = pd.DataFrame([${formattedRaw}], columns=FEATURE_COLUMNS)`,
          "assert X_raw.shape == (1, 4)",
          "assert np.isfinite(X_raw.to_numpy()).all() and (X_raw.to_numpy() > 0).all()",
        ],
        activeLine: 0,
        output: validationError
          ? `ValidationError: ${validationError}`
          : `Valid input shape (1, 4): ${formattedRaw}`,
      },
      {
        id: "l06-s2",
        title: "2. Apply Fitted StandardScaler().transform()",
        explanation:
          "Transform raw centimeter values using the exact mean_ and scale_ learned on the 120-row training split—never re-fit on the new input.",
        codeLines: [
          "# Uses training-fitted scaler.mean_ and scaler.scale_",
          "X_scaled = pipeline.named_steps['scaler'].transform(X_raw)",
          `# z = (x - mean_) / scale_ -> ${formattedScaled}`,
        ],
        activeLine: 1,
        output: prediction
          ? `Standardized vector z = ${formattedScaled}`
          : `Cannot scale invalid input: ${validationError}`,
      },
      {
        id: "l06-s3",
        title: "3. Compute predict() and predict_proba()",
        explanation:
          "LogisticRegression computes linear class scores (logits) and applies multinomial softmax to yield finite probabilities summing to 1.0.",
        codeLines: [
          "y_pred = pipeline.predict(X_raw)",
          "probs = pipeline.predict_proba(X_raw)",
          `# predict() -> '${prediction?.predictedClass ?? "error"}' | sum=${prediction ? prediction.probabilitySum.toFixed(4) : "N/A"}`,
        ],
        activeLine: 1,
        output: prediction
          ? `predict() -> '${prediction.predictedClass}'\npredict_proba() -> {${probText}}\nSum of probabilities = ${prediction.probabilitySum.toFixed(6)}`
          : `Inference blocked: ${validationError}`,
        challenge: {
          prompt:
            "If predict_proba() returns [0.0018, 0.3671, 0.6311] for classes_=['setosa', 'versicolor', 'virginica'], what does predict() output and what does the 0.3671 mean?",
          options: [
            "predict() outputs 'virginica', while 0.3671 indicates meaningful uncertainty toward 'versicolor'",
            "predict() outputs 'versicolor' and guarantees 100% accuracy",
            "The probabilities are broken because they do not include negative numbers",
          ],
          correctIndex: 0,
          feedback:
            "predict() selects the argmax ('virginica'), while predict_proba() reveals boundary overlap with 'versicolor'.",
        },
      },
      {
        id: "l06-s4",
        title: "4. Map Columns to model.classes_ & Interpret Uncertainty",
        explanation:
          "Always pair predict_proba() column j with model.classes_[j]. Remember: high estimated probability measures model confidence in feature space, not guaranteed real-world accuracy.",
        codeLines: [
          "for cls_label, p in zip(pipeline.classes_, probs[0]):",
          "    print(f'{cls_label}: {p:.4f}')",
          "# Note: Not all estimators (e.g., LinearSVC) implement predict_proba()",
        ],
        activeLine: 0,
        output: prediction
          ? `classes_ order: ${JSON.stringify(fixture.classifier.classes)}\n${
              isUncertain
                ? "Boundary case detected (max probability < 0.75): human review or threshold check advised."
                : "High-confidence region in fitted feature space (still an estimate, not guaranteed truth)."
            }`
          : "Fix invalid inputs to inspect probabilities.",
      },
    ];
  }, [features, fixture, prediction, validationError, isUncertain]);

  const handleComplete = useCallback(() => {
    toggleItemCompletion("completedLabs", "L06", true);
    setIsCompleted(true);
  }, []);

  const handleReset = useCallback(() => {
    setSelectedPreset("IRIS-01");
    setFeatures([5.1, 3.5, 1.4, 0.2]);
    setStepIndex(0);
  }, []);

  return (
    <InteractiveLabShell
      labId="L06"
      title="Prediction & Probability Explorer"
      subtopics={["2.3.2", "2.3.3", "2.4.3"]}
      simulationNotice="L06 executes genuine local mathematical inference in TypeScript using exact weights exported from Python Pipeline(StandardScaler + LogisticRegression), while the surrounding deployment workflow and step trace are an educational browser simulation (not a live Python/Flask API). Held-out test accuracy (0.9333 on 30 Iris test rows) applies strictly to that test split and is not a guarantee of generalization to arbitrary inputs."
      objectives={[
        "Adjust the 4 Iris centimeter features and inspect StandardScaler().transform() values",
        "Compare discrete predict() labels with full predict_proba() class distributions",
        "Inspect uncertain boundary cases (e.g., IRIS-07 Versicolor/Virginica overlap)",
        "Verify strict column mapping against model.classes_ = ['setosa', 'versicolor', 'virginica']",
      ]}
    >
      {/* Preset Experiments + Feature Sliders */}
      <div className="grid gap-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 lg:grid-cols-3">
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
            <SlidersHorizontal className="h-4 w-4 text-[var(--accent-primary)]" />
            <span>Predefined Experiments</span>
          </div>
          <select
            value={selectedPreset}
            onChange={(e) => handlePresetChange(e.target.value)}
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-2 text-xs text-[var(--text-primary)]"
            aria-label="Predefined Iris experiment"
          >
            <option value="custom">Custom Slider Values</option>
            {fixture.referenceCases.map((c) => (
              <option key={c.sampleId} value={c.sampleId}>
                {c.sampleId} — {c.note}
              </option>
            ))}
          </select>
          <p className="text-[11px] text-[var(--text-muted)]">
            Try <strong>IRIS-07</strong> or <strong>IRIS-08</strong> to inspect
            uncertain boundary probabilities!
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:col-span-2">
          {FEATURE_META.map((meta, idx) => (
            <div
              key={meta.key}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/50 p-3"
            >
              <div className="flex items-center justify-between text-xs">
                <label
                  htmlFor={`iris-feat-${idx}`}
                  className="font-semibold text-[var(--text-primary)]"
                >
                  {meta.label}
                </label>
                <span className="font-mono font-bold text-[var(--accent-primary)]">
                  {Number.isFinite(features[idx])
                    ? features[idx].toFixed(1)
                    : "—"}{" "}
                  cm
                </span>
              </div>
              <input
                id={`iris-feat-${idx}`}
                type="range"
                min={meta.min}
                max={meta.max}
                step={meta.step}
                value={
                  Number.isFinite(features[idx]) ? features[idx] : meta.min
                }
                onChange={(e) => handleFeatureChange(idx, e.target.value)}
                className="mt-2 w-full accent-[var(--accent-primary)]"
              />
            </div>
          ))}
        </div>
      </div>

      {/* Live Output Visualization */}
      {validationError || !prediction ? (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-rose-500/60 bg-rose-500/10 p-4 text-sm text-rose-800 dark:text-rose-200"
        >
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span>{validationError}</span>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                <BarChart3 className="h-4 w-4 text-[var(--accent-primary)]" />
                <span>predict() vs. predict_proba()</span>
              </div>
              <span
                data-testid="l06-predicted-class"
                className="rounded-full bg-sky-700 px-3 py-0.5 text-xs font-bold text-white"
              >
                predict(): {prediction.predictedClass}
              </span>
            </div>

            <div className="mt-4 space-y-3">
              {fixture.classifier.classes.map((clsName, idx) => {
                const prob = prediction.probabilities[idx];
                const pct = Math.round(prob * 1000) / 10;
                const isWinner = idx === prediction.predictedIndex;
                return (
                  <div key={clsName}>
                    <div className="flex justify-between text-xs">
                      <span className="font-mono font-semibold text-[var(--text-primary)]">
                        classes_[{idx}] = &apos;{clsName}&apos;
                      </span>
                      <span className="font-mono text-[var(--text-secondary)]">
                        {prob.toFixed(4)} ({pct.toFixed(1)}%)
                      </span>
                    </div>
                    <div className="mt-1 h-3 w-full overflow-hidden rounded-full bg-[var(--bg-surface-muted)]">
                      <div
                        className={`h-full rounded-full transition-all ${
                          isWinner
                            ? "bg-[var(--accent-primary)]"
                            : "bg-slate-400 dark:bg-slate-600"
                        }`}
                        style={{ width: `${Math.max(1, pct)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-4 flex items-start gap-2 rounded-lg bg-[var(--bg-surface-muted)] p-3 text-xs text-[var(--text-secondary)]">
              {isUncertain ? (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              ) : (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              )}
              <p>
                {isUncertain
                  ? `Boundary / uncertain region (max probability ${prediction.maxProbability.toFixed(4)} < 0.75). Probabilities remain estimates, not guaranteed truth.`
                  : `Confident region (max probability ${prediction.maxProbability.toFixed(4)}, sum=${prediction.probabilitySum.toFixed(4)}). Note: probability is a model score, not guaranteed real-world accuracy.`}
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Preprocessing Trace: StandardScaler().transform(X)
            </h2>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Each raw feature <code>x</code> is standardized using
              training-fitted <code>mean_</code> and <code>scale_</code>.
            </p>
            <table className="mt-3 w-full text-left font-mono text-xs">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                  <th className="py-1.5 pr-2">Feature</th>
                  <th className="py-1.5 pr-2">Raw x</th>
                  <th className="py-1.5 pr-2">mean_</th>
                  <th className="py-1.5">Scaled z</th>
                </tr>
              </thead>
              <tbody>
                {fixture.metadata.featureNames.map((fname, idx) => (
                  <tr
                    key={fname}
                    className="border-b border-[var(--border-subtle)]/50"
                  >
                    <td className="py-1.5 pr-2">{fname}</td>
                    <td className="py-1.5 pr-2">
                      {prediction.rawFeatures[idx].toFixed(1)}
                    </td>
                    <td className="py-1.5 pr-2">
                      {fixture.preprocessing.mean[idx].toFixed(3)}
                    </td>
                    <td className="py-1.5 font-semibold text-[var(--accent-primary)]">
                      {prediction.scaledFeatures[idx].toFixed(4)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <StepPlayer
        labId="L06"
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
