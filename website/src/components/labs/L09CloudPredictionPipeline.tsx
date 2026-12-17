import { useCallback, useEffect, useMemo, useState } from "react";
import { Cloud, FileDown, CheckCircle2, XCircle } from "lucide-react";
import { InteractiveLabShell } from "./InteractiveLabShell";
import { StepPlayer, type LabStep } from "./StepPlayer";
import { loadProgress, toggleItemCompletion } from "../../lib/progress";
import {
  predictIrisWithFixture,
  validateIrisFeatures,
  type IrisFixture,
} from "../../lib/irisInference";

interface L09Props {
  fixture: IrisFixture;
}

type BatchPreset = "clean_6" | "dirty_rows" | "missing_col";

interface RawSampleRow {
  recordId: string;
  sl: number;
  sw: number;
  pl: number;
  pw: number;
  missingCol?: boolean;
}

const CLEAN_ROWS: RawSampleRow[] = [
  { recordId: "REC-001", sl: 5.1, sw: 3.5, pl: 1.4, pw: 0.2 },
  { recordId: "REC-002", sl: 6.0, sw: 2.9, pl: 4.5, pw: 1.5 },
  { recordId: "REC-003", sl: 6.9, sw: 3.1, pl: 5.4, pw: 2.1 },
  { recordId: "REC-004", sl: 6.2, sw: 2.8, pl: 4.8, pw: 1.8 },
  { recordId: "REC-005", sl: 4.6, sw: 3.1, pl: 1.5, pw: 0.2 },
  { recordId: "REC-006", sl: 5.5, sw: 2.4, pl: 3.8, pw: 1.1 },
];

const DIRTY_ROWS: RawSampleRow[] = [
  { recordId: "ERR-01", sl: 5.1, sw: 3.5, pl: 1.4, pw: 0.2 },
  { recordId: "ERR-02", sl: 6.0, sw: Number.NaN, pl: 4.5, pw: 1.5 },
  { recordId: "ERR-03", sl: 6.3, sw: -2.5, pl: 5.1, pw: 1.9 },
  { recordId: "ERR-04", sl: 6.9, sw: 3.1, pl: 5.4, pw: 2.1 },
];

export function L09CloudPredictionPipeline({ fixture }: L09Props) {
  const [preset, setPreset] = useState<BatchPreset>("clean_6");
  const [chunkSize, setChunkSize] = useState<2 | 4 | 10>(4);
  const [stepIndex, setStepIndex] = useState<number>(0);
  const [isCompleted, setIsCompleted] = useState<boolean>(false);

  useEffect(() => {
    const { state } = loadProgress();
    setIsCompleted(state.completedLabs.includes("L09"));
  }, []);

  const evaluatedRows = useMemo(() => {
    if (preset === "missing_col") {
      return [
        {
          recordId: "SCHEMA-ERR",
          features: [5.1, 3.5, 1.4],
          error: "Missing required column(s): ['petal_width_cm']",
          predictedClass: null as string | null,
          confidence: null as number | null,
        },
      ];
    }
    const source = preset === "clean_6" ? CLEAN_ROWS : DIRTY_ROWS;
    return source.map((row) => {
      const vec = [row.sl, row.sw, row.pl, row.pw];
      const err = validateIrisFeatures(vec);
      if (err) {
        return {
          recordId: row.recordId,
          features: vec,
          error: err,
          predictedClass: null as string | null,
          confidence: null as number | null,
        };
      }
      const res = predictIrisWithFixture(fixture, vec);
      return {
        recordId: row.recordId,
        features: vec,
        error: null as string | null,
        predictedClass: res.predictedClass,
        confidence: res.maxProbability,
      };
    });
  }, [fixture, preset]);

  const validScored = evaluatedRows.filter((r) => r.predictedClass !== null);
  const csvContent = useMemo(() => {
    const header =
      "record_id,sepal_length_cm,sepal_width_cm,petal_length_cm,petal_width_cm,predicted_species,confidence";
    const lines = validScored.map(
      (r) =>
        `${r.recordId},${r.features[0]},${r.features[1]},${r.features[2]},${r.features[3]},${r.predictedClass},${(r.confidence ?? 0).toFixed(4)}`,
    );
    return [header, ...lines].join("\n");
  }, [validScored]);

  const handleDownloadCsv = () => {
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "l09_educational_predictions.csv";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const steps: LabStep[] = useMemo(() => {
    const chunks = Math.ceil(evaluatedRows.length / chunkSize);
    return [
      {
        id: "l09-s1",
        title: "1–3. Cloud Storage Access & DataFrame Load (Simulated)",
        explanation:
          "Locate dataset URI on Drive/Cloud Storage and stream records via pd.read_csv(..., chunksize=...).",
        codeLines: [
          `# Simulated cloud mirror: s3://sbccas-603-ml/${preset}.csv`,
          `reader = pd.read_csv(input_csv, chunksize=${chunkSize})`,
        ],
        activeLine: 1,
        output: `Selected '${preset}' (${evaluatedRows.length} rows, ${chunks} chunk(s) at chunksize=${chunkSize}).`,
      },
      {
        id: "l09-s2",
        title: "4–5. Schema Validation & StandardScaler Preprocessing",
        explanation:
          "Check missing columns, NaN values, negative bounds, and enforce exact training feature order before scaling.",
        codeLines: [
          "validate_feature_frame(chunk, FEATURE_COLUMNS)",
          "# Invalid rows isolated cleanly without writing corrupt partial CSV",
        ],
        activeLine: 0,
        output: `Validated=${validScored.length} row(s) | Rejected=${evaluatedRows.length - validScored.length} row(s).`,
      },
      {
        id: "l09-s3",
        title: "6–7. Restore Trusted Model & Score Batch (Genuine Math)",
        explanation:
          "Load trusted Pipeline(StandardScaler + LogisticRegression) once and execute predict() + predict_proba() preserving row order.",
        codeLines: [
          "model = joblib.load('iris_pipeline.joblib')  # Trusted local artifact",
          "preds = model.predict(clean_chunk)",
        ],
        activeLine: 1,
        output: `Scored ${validScored.length} rows using model_version=${fixture.metadata.testAccuracy} split pipeline.`,
        challenge: {
          prompt:
            "Where in a batch pipeline loop should joblib.load('iris_pipeline.joblib') be called?",
          options: [
            "Once before the chunk iteration loop starts",
            "Inside the chunk loop on every chunk",
            "On every individual row inside apply()",
          ],
          correctIndex: 0,
          feedback:
            "Loading the model once before the loop avoids repeated disk I/O and deserialization overhead.",
        },
      },
      {
        id: "l09-s4",
        title: "8–9. Atomic CSV Result Export (to_csv)",
        explanation:
          "Write scored rows via temp file + os.replace() keeping input IDs intact. Click Export Sample CSV above to inspect generated output.",
        codeLines: [
          "scored.to_csv(tmp_file, mode='w' if idx == 0 else 'a', header=(idx == 0), index=False)",
          "os.replace(tmp_file, final_csv)",
        ],
        activeLine: 1,
        output: `Educational CSV ready (${validScored.length} scored rows).`,
      },
    ];
  }, [
    evaluatedRows.length,
    validScored.length,
    preset,
    chunkSize,
    fixture.metadata.testAccuracy,
  ]);

  const handleReset = useCallback(() => {
    setPreset("clean_6");
    setChunkSize(4);
    setStepIndex(0);
  }, []);

  const handleComplete = useCallback(() => {
    toggleItemCompletion("completedLabs", "L09", true);
    setIsCompleted(true);
  }, []);

  return (
    <InteractiveLabShell
      labId="L09"
      title="Cloud Prediction Pipeline Simulator"
      subtopics={["3.3.1", "3.3.2", "3.3.3", "3.4.3"]}
      simulationNotice="Cloud storage retrieval and model loading stages are educational browser simulations. Valid row predictions use genuine client-side TypeScript mathematical inference matching Python scikit-learn."
      objectives={[
        "Trace the 9-stage pipeline from remote storage selection to prediction CSV output",
        "Observe graceful rejection of missing-column and invalid-measurement rows",
        "Inspect live scored predictions and export an educational CSV sample locally",
      ]}
    >
      <div className="flex flex-wrap items-end justify-between gap-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
        <div className="flex flex-wrap gap-4">
          <div>
            <label
              htmlFor="l09-preset"
              className="block text-xs font-semibold text-[var(--text-muted)]"
            >
              Cloud Dataset Preset
            </label>
            <select
              id="l09-preset"
              aria-label="Cloud dataset preset"
              value={preset}
              onChange={(e) => setPreset(e.target.value as BatchPreset)}
              className="mt-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-sm text-[var(--text-primary)]"
            >
              <option value="clean_6">
                Clean Batch (iris_batch_valid - 6 rows)
              </option>
              <option value="dirty_rows">
                Dirty Measurements (NaN & Negative)
              </option>
              <option value="missing_col">Missing Column Schema Error</option>
            </select>
          </div>
          <div>
            <label
              htmlFor="l09-chunk"
              className="block text-xs font-semibold text-[var(--text-muted)]"
            >
              Chunk Size
            </label>
            <select
              id="l09-chunk"
              aria-label="Pipeline chunk size"
              value={chunkSize}
              onChange={(e) =>
                setChunkSize(Number(e.target.value) as 2 | 4 | 10)
              }
              className="mt-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-sm text-[var(--text-primary)]"
            >
              <option value={2}>chunksize=2</option>
              <option value={4}>chunksize=4</option>
              <option value={10}>chunksize=10</option>
            </select>
          </div>
        </div>

        <button
          type="button"
          onClick={handleDownloadCsv}
          disabled={validScored.length === 0}
          className="inline-flex items-center gap-1.5 rounded-lg bg-sky-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-800 disabled:opacity-50"
        >
          <FileDown className="h-4 w-4" />
          Export Educational CSV ({validScored.length} rows)
        </button>
      </div>

      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
            <Cloud className="h-4 w-4 text-[var(--accent-primary)]" />
            <span>Pipeline Validation &amp; Scoring Preview</span>
          </div>
          <span className="font-mono text-xs text-[var(--text-muted)]">
            Model: iris-logreg-v1.0.0
          </span>
        </div>

        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left font-mono text-xs">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                <th className="py-1.5 pr-3">Record</th>
                <th className="py-1.5 pr-3">Features</th>
                <th className="py-1.5 pr-3">Status / Prediction</th>
                <th className="py-1.5">Confidence</th>
              </tr>
            </thead>
            <tbody>
              {evaluatedRows.map((row) => (
                <tr
                  key={row.recordId}
                  className="border-b border-[var(--border-subtle)]/50"
                >
                  <td className="py-1.5 pr-3 font-bold">{row.recordId}</td>
                  <td className="py-1.5 pr-3">[{row.features.join(", ")}]</td>
                  <td className="py-1.5 pr-3">
                    {row.error ? (
                      <span className="inline-flex items-center gap-1 text-rose-700 dark:text-rose-300">
                        <XCircle className="h-3.5 w-3.5" /> {row.error}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300">
                        <CheckCircle2 className="h-3.5 w-3.5" />{" "}
                        {row.predictedClass}
                      </span>
                    )}
                  </td>
                  <td className="py-1.5">
                    {row.confidence !== null
                      ? `${(row.confidence * 100).toFixed(1)}%`
                      : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <StepPlayer
        labId="L09"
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
