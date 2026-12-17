import { useCallback, useEffect, useMemo, useState } from "react";
import { Layers, Database, Cpu, AlertTriangle } from "lucide-react";
import { InteractiveLabShell } from "./InteractiveLabShell";
import { StepPlayer, type LabStep } from "./StepPlayer";
import { loadProgress, toggleItemCompletion } from "../../lib/progress";

type ModeToggle = "chunked" | "full_memory";
type EdgeScenario = "normal" | "zero_rows" | "invalid_chunk";

export function L07BatchProcessingSimulator() {
  const [totalRows, setTotalRows] = useState<number>(1000);
  const [chunkSize, setChunkSize] = useState<number>(250);
  const [execMode, setExecMode] = useState<ModeToggle>("chunked");
  const [edgeScenario, setEdgeScenario] = useState<EdgeScenario>("normal");
  const [stepIndex, setStepIndex] = useState<number>(0);
  const [isCompleted, setIsCompleted] = useState<boolean>(false);

  useEffect(() => {
    const { state } = loadProgress();
    setIsCompleted(state.completedLabs.includes("L07"));
  }, []);

  const effectiveRows = edgeScenario === "zero_rows" ? 0 : totalRows;
  const effectiveChunk = edgeScenario === "invalid_chunk" ? 0 : chunkSize;

  const stats = useMemo(() => {
    if (effectiveChunk <= 0) {
      return {
        valid: false,
        error: "ValueError: chunksize must be a positive integer (> 0).",
        chunkCount: 0,
        chunkSizesPreview: [] as number[],
        partialLastChunk: 0,
        illustrativeChunkRamMb: 0,
        illustrativeFullRamMb:
          Math.round(((effectiveRows * 48 * 4) / (1024 * 1024)) * 1000) / 1000,
      };
    }
    if (effectiveRows === 0) {
      return {
        valid: false,
        error:
          "EmptyDataError / ValueError: Dataset contains 0 data rows to iterate.",
        chunkCount: 0,
        chunkSizesPreview: [] as number[],
        partialLastChunk: 0,
        illustrativeChunkRamMb: 0,
        illustrativeFullRamMb: 0,
      };
    }
    const chunkCount = Math.ceil(effectiveRows / effectiveChunk);
    const fullChunks = Math.floor(effectiveRows / effectiveChunk);
    const rem = effectiveRows % effectiveChunk;
    const partialLast = rem === 0 ? effectiveChunk : rem;
    const preview: number[] = [];
    for (let i = 0; i < Math.min(chunkCount, 6); i += 1) {
      preview.push(
        i === chunkCount - 1
          ? partialLast
          : Math.min(effectiveChunk, effectiveRows),
      );
    }
    // Illustrative ~192 bytes/row in Pandas RAM (educational estimate only)
    const illustrativeFullRamMb =
      Math.round(((effectiveRows * 192) / (1024 * 1024)) * 1000) / 1000;
    const illustrativeChunkRamMb =
      Math.round(
        ((Math.min(effectiveRows, effectiveChunk) * 192) / (1024 * 1024)) *
          1000,
      ) / 1000;
    return {
      valid: true,
      error: null,
      chunkCount,
      chunkSizesPreview: preview,
      partialLastChunk: partialLast,
      fullChunksCount: fullChunks,
      illustrativeChunkRamMb,
      illustrativeFullRamMb,
    };
  }, [effectiveRows, effectiveChunk]);

  const rowsDone = useMemo(() => {
    if (!stats.valid) return 0;
    if (execMode === "full_memory") return stepIndex >= 2 ? effectiveRows : 0;
    if (stepIndex === 0) return 0;
    if (stepIndex === 1) return Math.min(effectiveRows, effectiveChunk);
    if (stepIndex === 2) return Math.min(effectiveRows, effectiveChunk * 2);
    return effectiveRows;
  }, [stats.valid, execMode, stepIndex, effectiveRows, effectiveChunk]);

  const steps: LabStep[] = useMemo(() => {
    return [
      {
        id: "l07-s1",
        title: "1. Open CSV Stream / Full Read Plan",
        explanation:
          "Inspect total row count and chunksize. Formula: number_of_chunks = ceil(total_rows / chunksize).",
        codeLines: [
          `total_rows = ${effectiveRows}`,
          `chunksize = ${effectiveChunk}`,
          execMode === "chunked"
            ? `reader = pd.read_csv("iris_cloud_batch.csv", chunksize=${effectiveChunk})`
            : `df = pd.read_csv("iris_cloud_batch.csv")  # Loads all rows into RAM`,
        ],
        activeLine: 2,
        output: stats.error
          ? `ERROR DETECTED: ${stats.error}`
          : `Planned ${stats.chunkCount} chunk(s) across ${effectiveRows.toLocaleString()} rows. Last chunk size: ${stats.partialLastChunk}.`,
      },
      {
        id: "l07-s2",
        title: "2. Process Leading Batch & Bound Peak RAM",
        explanation:
          execMode === "chunked"
            ? "Each iteration holds only one chunk DataFrame in RAM at a time before appending scored predictions."
            : "Full-memory mode allocates all rows at once — risky for multi-GB datasets.",
        codeLines: [
          "for idx, chunk in enumerate(reader):",
          "    preds = pipeline.predict(chunk[FEATURE_COLUMNS])",
          "    chunk['predicted_species'] = preds",
          "    chunk.to_csv(tmp_out, mode='w' if idx == 0 else 'a', header=(idx == 0), index=False)",
        ],
        activeLine: 1,
        output: stats.error
          ? `Aborted safely before allocating batch buffers: ${stats.error}`
          : `Illustrative active RAM: ${
              execMode === "chunked"
                ? stats.illustrativeChunkRamMb
                : stats.illustrativeFullRamMb
            } MB (${execMode === "chunked" ? "chunk-bounded" : "full DataFrame"}).`,
      },
      {
        id: "l07-s3",
        title: "3. Handle Partial Final Chunk & Verify Single Header",
        explanation:
          "When total_rows is not divisible by chunksize, the trailing chunk carries (total_rows % chunksize) rows; header=(idx == 0) prevents duplicate CSV headers.",
        codeLines: [
          `# Final partial chunk check: ${stats.partialLastChunk} rows`,
          "assert header_lines_in_output == 1",
          "os.replace(tmp_out, final_out)",
        ],
        activeLine: 0,
        output: stats.error
          ? `No corrupt output written (${stats.error}).`
          : `All ${stats.chunkCount} chunk(s) checked -> trailing partial chunk = ${stats.partialLastChunk} row(s).`,
        challenge: {
          prompt:
            "If a dataset has 1,000 rows and chunksize=300, how many chunks run and how large is the last chunk?",
          options: [
            "4 chunks; trailing chunk has 100 rows",
            "3 chunks; trailing 100 rows are dropped",
            "4 chunks of 250 rows each",
          ],
          correctIndex: 0,
          feedback:
            "ceil(1000 / 300) = 4 chunks (300 + 300 + 300 + 100 = 1,000 rows).",
        },
      },
      {
        id: "l07-s4",
        title: "4. Distinguish Chunking from Distributed Spark",
        explanation:
          "Single-host Pandas chunksize reduces RAM on ONE Python VM; it is NOT distributed cluster parallelism across nodes like Spark.",
        codeLines: [
          "# Single-node Pandas streaming -> bounded RAM, sequential CPU",
          "# Multi-node Apache Spark (Sem V) -> partitioned across cluster executors",
        ],
        activeLine: 0,
        output: stats.error
          ? `Pipeline exited cleanly with validation guard.`
          : `Completed ${effectiveRows.toLocaleString()} rows in ${stats.chunkCount} sequential single-VM chunk(s).`,
      },
    ];
  }, [effectiveRows, effectiveChunk, execMode, stats]);

  const handleComplete = useCallback(() => {
    toggleItemCompletion("completedLabs", "L07", true);
    setIsCompleted(true);
  }, []);

  const handleReset = useCallback(() => {
    setTotalRows(1000);
    setChunkSize(250);
    setExecMode("chunked");
    setEdgeScenario("normal");
    setStepIndex(0);
  }, []);

  return (
    <InteractiveLabShell
      labId="L07"
      title="Big Data Batch Processing Simulator"
      subtopics={["3.1.1", "3.1.2", "3.1.3", "3.4.1"]}
      simulationNotice="Educational single-node batch streaming simulation. Memory figures are illustrative classroom estimates (~192 B/row in Pandas RAM); browser JS is not running distributed cloud clusters."
      objectives={[
        "Compute exact chunk counts with ceil(total_rows / chunk_size) and inspect partial final chunks",
        "Contrast chunked single-node streaming against full DataFrame memory allocation",
        "Handle edge cases cleanly: 0-row files, chunksize > total_rows, and invalid chunksize <= 0",
        "Understand why Pandas chunking on one VM differs from distributed Spark processing",
      ]}
    >
      <div className="grid gap-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label
            htmlFor="l07-rows"
            className="block text-xs font-semibold text-[var(--text-muted)]"
          >
            Dataset Size (Rows)
          </label>
          <select
            id="l07-rows"
            aria-label="Dataset row count"
            value={totalRows}
            disabled={edgeScenario === "zero_rows"}
            onChange={(e) => setTotalRows(Number(e.target.value))}
            className="mt-1.5 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-sm text-[var(--text-primary)] disabled:opacity-50"
          >
            <option value={100}>100 rows (Small)</option>
            <option value={1000}>1,000 rows (Standard CSV)</option>
            <option value={10000}>10,000 rows (Medium)</option>
            <option value={100000}>100,000 rows (Large)</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="l07-chunk"
            className="block text-xs font-semibold text-[var(--text-muted)]"
          >
            Chunk Size (rows/batch)
          </label>
          <select
            id="l07-chunk"
            aria-label="Chunk size"
            value={chunkSize}
            disabled={edgeScenario === "invalid_chunk"}
            onChange={(e) => setChunkSize(Number(e.target.value))}
            className="mt-1.5 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-sm text-[var(--text-primary)] disabled:opacity-50"
          >
            <option value={50}>50 rows</option>
            <option value={250}>250 rows</option>
            <option value={300}>300 rows (Partial end)</option>
            <option value={1500}>1,500 rows (Exceeds 1k)</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="l07-mode"
            className="block text-xs font-semibold text-[var(--text-muted)]"
          >
            Processing Strategy
          </label>
          <select
            id="l07-mode"
            aria-label="Processing strategy"
            value={execMode}
            onChange={(e) => setExecMode(e.target.value as ModeToggle)}
            className="mt-1.5 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-sm text-[var(--text-primary)]"
          >
            <option value="chunked">Chunked (chunksize)</option>
            <option value="full_memory">Full DataFrame in RAM</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="l07-edge"
            className="block text-xs font-semibold text-[var(--text-muted)]"
          >
            Edge-Case Test
          </label>
          <select
            id="l07-edge"
            aria-label="Edge case scenario"
            value={edgeScenario}
            onChange={(e) => setEdgeScenario(e.target.value as EdgeScenario)}
            className="mt-1.5 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-sm text-[var(--text-primary)]"
          >
            <option value="normal">Normal Valid CSV</option>
            <option value="zero_rows">0-Row Empty CSV</option>
            <option value="invalid_chunk">Invalid chunksize (0)</option>
          </select>
        </div>
      </div>

      {stats.error ? (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-rose-500/60 bg-rose-500/10 p-4 text-sm text-rose-800 dark:text-rose-200"
        >
          <AlertTriangle className="h-5 w-5 shrink-0" />
          <span data-testid="l07-error">{stats.error}</span>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
              <Layers className="h-4 w-4 text-[var(--accent-primary)]" />
              <span>Chunk Calculation</span>
            </div>
            <p
              className="mt-2 font-mono text-xl font-bold text-[var(--text-primary)]"
              data-testid="l07-chunk-count"
            >
              {stats.chunkCount.toLocaleString()} chunk(s)
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              ceil({effectiveRows.toLocaleString()} / {effectiveChunk}) ·
              Trailing chunk: <strong>{stats.partialLastChunk} rows</strong>
            </p>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
              <Database className="h-4 w-4 text-[var(--accent-primary)]" />
              <span>Chunk Queue &amp; Progress</span>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {stats.chunkSizesPreview.map((sz, i) => (
                <span
                  key={`${sz}-${i}`}
                  className="rounded bg-[var(--accent-soft)] px-2 py-0.5 font-mono text-xs text-[var(--accent-primary)]"
                >
                  #{i + 1}: {sz}
                </span>
              ))}
              {stats.chunkCount > 6 && (
                <span className="text-xs text-[var(--text-muted)]">
                  … +{stats.chunkCount - 6} more
                </span>
              )}
            </div>
            <p className="mt-2 text-xs text-[var(--text-secondary)]">
              Rows scored: <strong>{rowsDone.toLocaleString()}</strong> /{" "}
              {effectiveRows.toLocaleString()}
            </p>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
              <Cpu className="h-4 w-4 text-[var(--accent-secondary)]" />
              <span>Illustrative Memory Estimate</span>
            </div>
            <p className="mt-2 font-mono text-xl font-bold text-[var(--text-primary)]">
              {execMode === "chunked"
                ? stats.illustrativeChunkRamMb
                : stats.illustrativeFullRamMb}{" "}
              MB
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Full load: {stats.illustrativeFullRamMb} MB vs Chunk-bounded:{" "}
              {stats.illustrativeChunkRamMb} MB (illustrative estimate).
            </p>
          </div>
        </div>
      )}

      <StepPlayer
        labId="L07"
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
