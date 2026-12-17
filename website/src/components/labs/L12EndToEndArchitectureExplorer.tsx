import { useCallback, useEffect, useMemo, useState } from "react";
import { Network, Sparkles, ArrowRight } from "lucide-react";
import { InteractiveLabShell } from "./InteractiveLabShell";
import { StepPlayer, type LabStep } from "./StepPlayer";
import { loadProgress, toggleItemCompletion } from "../../lib/progress";
import {
  predictIrisWithFixture,
  type IrisFixture,
} from "../../lib/irisInference";
import { withBase } from "../../lib/paths";

interface L12Props {
  fixture: IrisFixture;
}

type ArchitectureMode = "training" | "batch_unit3" | "api_unit4";
type FaultMode = "none" | "skew_refit" | "bad_422";

const STAGES = [
  {
    id: 1,
    title: "1. Cloud / Local Storage",
    unit: "Unit 1",
    desc: "Persistent datasets in Google Drive / buckets / local datasets/ CSVs.",
  },
  {
    id: 2,
    title: "2. Data Ingestion",
    unit: "Units 1 & 3",
    desc: "Read via pd.read_csv(..., chunksize=...) or drive.mount().",
  },
  {
    id: 3,
    title: "3. Schema & Preprocessing",
    unit: "Unit 3",
    desc: "Enforce feature columns & reuse fitted StandardScaler().transform().",
  },
  {
    id: 4,
    title: "4. Model Training",
    unit: "Unit 2",
    desc: "Fit Pipeline(StandardScaler + LogisticRegression) on X_train only.",
  },
  {
    id: 5,
    title: "5. Model Serialization",
    unit: "Unit 2",
    desc: "Persist trusted artifact via pickle.dump() / joblib.dump() + metadata.",
  },
  {
    id: 6,
    title: "6. Trusted Restore",
    unit: "Units 2 & 3",
    desc: "Load trusted local artifact once before batch loops or API serving.",
  },
  {
    id: 7,
    title: "7. Batch Inference",
    unit: "Unit 3",
    desc: "Score multi-chunk CSV batches atomically preserving row order.",
  },
  {
    id: 8,
    title: "8. Flask REST API",
    unit: "Unit 4",
    desc: "Serve /health, /model-info, /predict, /predict-batch with validation.",
  },
  {
    id: 9,
    title: "9. Requests Client / UI",
    unit: "Unit 4",
    desc: "Submit JSON payloads with explicit timeouts and error checks.",
  },
  {
    id: 10,
    title: "10. Scored Outputs",
    unit: "Units 3 & 4",
    desc: "Receive JSON predictions + export audit-complete results via to_csv().",
  },
];

export function L12EndToEndArchitectureExplorer({ fixture }: L12Props) {
  const [selectedStageId, setSelectedStageId] = useState<number>(8);
  const [mode, setMode] = useState<ArchitectureMode>("api_unit4");
  const [fault, setFault] = useState<FaultMode>("none");
  const [sampleId, setSampleId] = useState<string>("IRIS-07");
  const [stepIndex, setStepIndex] = useState<number>(0);
  const [isCompleted, setIsCompleted] = useState<boolean>(false);

  useEffect(() => {
    const { state } = loadProgress();
    setIsCompleted(state.completedLabs.includes("L12"));
  }, []);

  const activeCase = useMemo(
    () =>
      fixture.referenceCases.find((c) => c.sampleId === sampleId) ??
      fixture.referenceCases[0],
    [fixture, sampleId],
  );

  const liveMath = useMemo(
    () => predictIrisWithFixture(fixture, activeCase.input),
    [fixture, activeCase],
  );

  const selectedStage =
    STAGES.find((s) => s.id === selectedStageId) ?? STAGES[0];

  const steps: LabStep[] = useMemo(() => {
    const scaledText = liveMath.scaledFeatures
      .map((v) => v.toFixed(4))
      .join(", ");
    return [
      {
        id: "l12-s1",
        title: `Stage A — Acquire Input (${mode === "batch_unit3" ? "CSV Batch" : "Sample Record"})`,
        explanation: `Trace ${activeCase.sampleId} (${activeCase.note}) entering from ${
          mode === "training"
            ? "Iris training split (Unit 2)"
            : mode === "batch_unit3"
              ? "Cloud/Local CSV stream (Unit 3)"
              : "Client JSON POST body (Unit 4)"
        }.`,
        codeLines: [
          `sample_input = ${JSON.stringify(activeCase.input)}  # cm`,
          "# Feature order locked: sepal_len, sepal_wid, petal_len, petal_wid",
        ],
        activeLine: 0,
        output: `Record ${activeCase.sampleId} ingested -> raw=${JSON.stringify(activeCase.input)}`,
      },
      {
        id: "l12-s2",
        title: "Stage B — Validate Schema & Apply StandardScaler",
        explanation:
          fault === "bad_422"
            ? "FAULT SIMULATED: Negative measurement triggers HTTP 422 OUT_OF_RANGE before inference!"
            : fault === "skew_refit"
              ? "FAULT SIMULATED: Refitting StandardScaler on single sample resets z=[0,0,0,0]!"
              : "Genuine client-side math computes z = (x - training_mean) / training_scale.",
        codeLines: [
          "clean = validate_record(sample_input)",
          "z = (clean - scaler.mean_) / scaler.scale_",
        ],
        activeLine: 1,
        output:
          fault === "bad_422"
            ? "HTTP 422 OUT_OF_RANGE — Aborted safely."
            : fault === "skew_refit"
              ? "Skewed z=[0.0000, 0.0000, 0.0000, 0.0000] (corrupted preprocessing!)"
              : `Verified scaled vector z = [${scaledText}]`,
      },
      {
        id: "l12-s3",
        title: "Stage C — Pipeline Inference & Delivered Output",
        explanation:
          "Multinomial softmax maps linear scores to probabilities matching model.classes_.",
        codeLines: [
          "pred = pipeline.predict(X)",
          "probs = pipeline.predict_proba(X)",
          "# Identical across direct Python, Pickle, Joblib, Batch CSV, Flask API & Client",
        ],
        activeLine: 0,
        output:
          fault === "bad_422"
            ? "No prediction emitted on invalid request."
            : `Prediction (${mode}): class='${liveMath.predictedClass}' | max_prob=${liveMath.maxProbability.toFixed(4)}`,
        challenge: {
          prompt:
            "Why does the Flagship Capstone centralize preprocessing & prediction inside one service_core.py module?",
          options: [
            "So batch CLI scoring, Pickle/Joblib loading, and Flask API endpoints share identical schema checks & predictions",
            "Because GitHub Pages compiles Python files into server processes",
            "To allow clients to upload arbitrary untrusted Pickle weights via POST",
          ],
          correctIndex: 0,
          feedback:
            "Sharing one validated pipeline logic ensures zero training-serving skew across CLI, batch, and API endpoints.",
        },
      },
    ];
  }, [activeCase, liveMath, mode, fault]);

  const handleReset = useCallback(() => {
    setSelectedStageId(8);
    setMode("api_unit4");
    setFault("none");
    setSampleId("IRIS-07");
    setStepIndex(0);
  }, []);

  const handleComplete = useCallback(() => {
    toggleItemCompletion("completedLabs", "L12", true);
    setIsCompleted(true);
  }, []);

  return (
    <InteractiveLabShell
      labId="L12"
      title="End-to-End Cloud ML Architecture Explorer (Capstone Map)"
      subtopics={["4.3.1", "4.3.2", "4.3.3"]}
      simulationNotice="Interactive architecture simulation tracing a real sample record across all four Subject 603 units. Probability/scaling numbers execute genuine client-side TypeScript math; run the real Python + Flask Capstone locally via /projects/capstone/."
      objectives={[
        "Click through all 10 architecture nodes connecting Units 1–4 and the Flagship Capstone",
        "Switch between Training, Batch Inference (Unit 3), and Flask API Serving (Unit 4) modes",
        "Inspect live mathematical tracing vs. error scenarios across schema & API layers",
      ]}
    >
      <div className="grid gap-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:grid-cols-3">
        <div>
          <label
            htmlFor="l12-mode"
            className="block text-xs font-semibold text-[var(--text-muted)]"
          >
            System Execution Mode
          </label>
          <select
            id="l12-mode"
            aria-label="Architecture execution mode"
            value={mode}
            onChange={(e) => setMode(e.target.value as ArchitectureMode)}
            className="mt-1.5 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
          >
            <option value="training">
              Training &amp; Serialization (Units 1–2)
            </option>
            <option value="batch_unit3">
              Chunked Batch Inference (Unit 3)
            </option>
            <option value="api_unit4">
              Flask REST API + Requests Client (Unit 4)
            </option>
          </select>
        </div>

        <div>
          <label
            htmlFor="l12-sample"
            className="block text-xs font-semibold text-[var(--text-muted)]"
          >
            Trace Sample Record
          </label>
          <select
            id="l12-sample"
            aria-label="Sample Iris record"
            value={sampleId}
            onChange={(e) => setSampleId(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
          >
            {fixture.referenceCases.map((rc) => (
              <option key={rc.sampleId} value={rc.sampleId}>
                {rc.sampleId} — {rc.note}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="l12-fault"
            className="block text-xs font-semibold text-[var(--text-muted)]"
          >
            Error Scenario Demonstration
          </label>
          <select
            id="l12-fault"
            aria-label="Error scenario"
            value={fault}
            onChange={(e) => setFault(e.target.value as FaultMode)}
            className="mt-1.5 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
          >
            <option value="none">Normal Verified End-to-End Flow</option>
            <option value="skew_refit">
              Skew Error (Incorrect Scaler Refit)
            </option>
            <option value="bad_422">
              API Rejection (422 Negative Feature)
            </option>
          </select>
        </div>
      </div>

      {/* Clickable 10-node architecture map */}
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
            <Network className="h-4 w-4 text-[var(--accent-primary)]" />
            <span>
              Interactive 10-Stage Capstone Pipeline (Click any component)
            </span>
          </div>
          <a
            href={withBase("projects/capstone/")}
            className="inline-flex items-center gap-1 rounded-lg bg-sky-700 px-3 py-1 text-xs font-semibold text-white hover:bg-sky-800"
          >
            Open Capstone Showcase <ArrowRight className="h-3.5 w-3.5" />
          </a>
        </div>

        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
          {STAGES.map((st) => {
            const active = st.id === selectedStageId;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => setSelectedStageId(st.id)}
                className={`rounded-lg border p-2.5 text-left transition ${
                  active
                    ? "border-[var(--accent-primary)] bg-[var(--accent-soft)]/50 text-[var(--text-primary)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/40 text-[var(--text-secondary)] hover:border-[var(--accent-primary)]"
                }`}
              >
                <span className="block text-[10px] font-bold text-[var(--accent-primary)]">
                  {st.unit}
                </span>
                <span className="mt-0.5 block text-xs font-semibold">
                  {st.title}
                </span>
              </button>
            );
          })}
        </div>

        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/60 p-3 text-xs">
          <div className="flex items-center gap-2 font-bold text-[var(--text-primary)]">
            <Sparkles className="h-4 w-4 text-[var(--accent-secondary)]" />
            <span>
              {selectedStage.title} ({selectedStage.unit})
            </span>
          </div>
          <p className="mt-1 text-[var(--text-secondary)]">
            {selectedStage.desc}
          </p>
        </div>
      </div>

      <StepPlayer
        labId="L12"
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
