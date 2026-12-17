import { useCallback, useEffect, useMemo, useState } from "react";
import { Database, Lock, Globe, KeyRound, Layers } from "lucide-react";
import { InteractiveLabShell } from "./InteractiveLabShell";
import { StepPlayer, type LabStep } from "./StepPlayer";
import { loadProgress, toggleItemCompletion } from "../../lib/progress";

type FileFormat = "CSV" | "JSON" | "Parquet";
type AccessMode = "private_iam" | "signed_url" | "public_read";

export function L02CloudStorageSimulator() {
  const [datasetName, setDatasetName] = useState("retail_transactions");
  const [format, setFormat] = useState<FileFormat>("CSV");
  const [sizeMb, setSizeMb] = useState<number>(512);
  const [chunkSizeMb, setChunkSizeMb] = useState<number>(128);
  const [replicationFactor, setReplicationFactor] = useState<1 | 3>(3);
  const [accessMode, setAccessMode] = useState<AccessMode>("private_iam");
  const [requesterAuthorized, setRequesterAuthorized] = useState<boolean>(true);
  const [stepIndex, setStepIndex] = useState<number>(0);
  const [isCompleted, setIsCompleted] = useState<boolean>(false);

  useEffect(() => {
    const { state } = loadProgress();
    setIsCompleted(state.completedLabs.includes("L02"));
  }, []);

  const simulation = useMemo(() => {
    const ext = format.toLowerCase();
    const objectKey = `datasets/unit1/${datasetName}.${ext}`;
    const numChunks = Math.max(1, Math.ceil(sizeMb / chunkSizeMb));
    const totalStoredMb = sizeMb * replicationFactor;
    const zones = [
      "Zone-A (ap-south-1a)",
      "Zone-B (ap-south-1b)",
      "Zone-C (ap-south-1c)",
    ];

    const chunks = Array.from({ length: Math.min(numChunks, 8) }, (_, idx) => {
      const remaining = sizeMb - idx * chunkSizeMb;
      const actualSize = Math.min(chunkSizeMb, Math.max(1, remaining));
      return {
        chunkId: `part-${String(idx + 1).padStart(3, "0")}`,
        sizeMb: actualSize,
        primaryZone: zones[idx % zones.length],
        replicas: replicationFactor,
      };
    });

    const accessAllowed = accessMode === "public_read" || requesterAuthorized;

    return {
      objectKey,
      numChunks,
      totalStoredMb,
      chunks,
      accessAllowed,
      etag: `etag-${sizeMb}-${format.toLowerCase()}-${numChunks}`,
    };
  }, [
    datasetName,
    format,
    sizeMb,
    chunkSizeMb,
    replicationFactor,
    accessMode,
    requesterAuthorized,
  ]);

  const steps: LabStep[] = useMemo(() => {
    return [
      {
        id: "l02-step-1",
        title: "1. Package Dataset as an Object with Metadata",
        explanation:
          "Unlike local nested folders, cloud object storage stores each dataset as an object key inside a bucket alongside metadata (Content-Type, Content-Length, ETag).",
        codeLines: [
          `bucket = "sbccas-cloudml-datasets"`,
          `object_key = "${simulation.objectKey}"`,
          `metadata = {"size_mb": ${sizeMb}, "format": "${format}", "etag": "${simulation.etag}"}`,
          `print("Registered object:", object_key)`,
        ],
        activeLine: 1,
        output: `Bucket: sbccas-cloudml-datasets\nObject Key: ${simulation.objectKey}\nETag: ${simulation.etag}`,
      },
      {
        id: "l02-step-2",
        title: "2. Conceptual Partitioning & Chunking",
        explanation: `A ${sizeMb} MB file divided at ${chunkSizeMb} MB chunks creates ${simulation.numChunks} conceptual part(s). Note: real cloud providers manage internal block/shard layouts transparently and differ across AWS S3, GCS, and Azure Blob.`,
        codeLines: [
          `dataset_size_mb = ${sizeMb}`,
          `chunk_size_mb = ${chunkSizeMb}`,
          `parts = ceil(dataset_size_mb / chunk_size_mb)  # -> ${simulation.numChunks}`,
          `print(f"Prepared {parts} conceptual upload chunk(s)")`,
        ],
        activeLine: 2,
        output: `Total logical size: ${sizeMb} MB\nChunk threshold: ${chunkSizeMb} MB\nConceptual partitions: ${simulation.numChunks}`,
        challenge: {
          prompt:
            "Why do cloud storage systems split very large uploads into chunks/parts?",
          options: [
            "To enable parallel transfers and retry only failed parts on network drops",
            "Because Python strings cannot store paths longer than 10 characters",
            "To convert CSV files automatically into JPEG images",
          ],
          correctIndex: 0,
          feedback:
            "Multipart chunked uploads allow parallel throughput and resilient retries if a single chunk fails.",
        },
      },
      {
        id: "l02-step-3",
        title: "3. Replication Across Storage Zones",
        explanation:
          replicationFactor === 3
            ? "With conceptual 3x replication, copies are placed across multiple failure zones so losing one rack or zone does not lose your dataset."
            : "With 1x (no redundancy), total footprint is smaller, but a single storage-node outage makes the dataset unavailable.",
        codeLines: [
          `replication_factor = ${replicationFactor}`,
          `physical_footprint_mb = ${sizeMb} * replication_factor`,
          `print("Physical footprint across zones:", physical_footprint_mb, "MB")`,
        ],
        activeLine: 1,
        output: `Replication Factor: ${replicationFactor}x\nConceptual Physical Footprint: ${simulation.totalStoredMb} MB\nDurability mode: ${
          replicationFactor === 3
            ? "Multi-zone redundancy"
            : "Single copy (low fault tolerance)"
        }`,
      },
      {
        id: "l02-step-4",
        title: "4. Verify Access Permissions & Retrieval",
        explanation:
          "Before a cloud notebook or ML service can read an object, the storage layer evaluates IAM policies, signed URLs, or public bucket settings.",
        codeLines: [
          `access_policy = "${accessMode}"`,
          `has_valid_token = ${requesterAuthorized ? "True" : "False"}`,
          `if access_policy == "public_read" or has_valid_token:`,
          `    status = "200 OK — Streaming dataset to ML environment"`,
          `else:`,
          `    status = "403 AccessDenied — Missing credentials/signature"`,
        ],
        activeLine: simulation.accessAllowed ? 3 : 5,
        output: simulation.accessAllowed
          ? `HTTP 200 OK: Authorized retrieval of ${simulation.objectKey} (${sizeMb} MB).`
          : `HTTP 403 AccessDenied: Policy '${accessMode}' rejected unauthenticated request.`,
      },
    ];
  }, [
    simulation,
    sizeMb,
    format,
    chunkSizeMb,
    replicationFactor,
    accessMode,
    requesterAuthorized,
  ]);

  const handleComplete = useCallback(() => {
    toggleItemCompletion("completedLabs", "L02", true);
    setIsCompleted(true);
  }, []);

  const handleReset = useCallback(() => {
    setDatasetName("retail_transactions");
    setFormat("CSV");
    setSizeMb(512);
    setChunkSizeMb(128);
    setReplicationFactor(3);
    setAccessMode("private_iam");
    setRequesterAuthorized(true);
    setStepIndex(0);
  }, []);

  return (
    <InteractiveLabShell
      labId="L02"
      title="Cloud Storage Simulator"
      subtopics={["1.2.1", "1.2.2", "1.2.3"]}
      simulationNotice="Conceptual educational simulator. Different object storage services (AWS S3, Google Cloud Storage, Azure Blob Storage) implement physical erasure coding, replication, and partitioning differently under the hood."
      objectives={[
        "Inspect bucket object keys and file metadata",
        "Observe how dataset size and chunk thresholds affect conceptual partitioning",
        "Visualize fault-tolerance tradeoffs between 1x and 3x replication",
        "Test Private IAM, Signed URL, and Public Read access checks",
      ]}
    >
      {/* Controls */}
      <div className="grid gap-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <label className="block text-xs font-semibold text-[var(--text-muted)]">
            Dataset Name & Format
          </label>
          <div className="mt-1.5 flex gap-2">
            <input
              type="text"
              value={datasetName}
              onChange={(e) =>
                setDatasetName(
                  e.target.value.replace(/[^a-zA-Z0-9_-]/g, "") || "dataset",
                )
              }
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-sm text-[var(--text-primary)]"
              aria-label="Dataset filename"
            />
            <select
              value={format}
              onChange={(e) => setFormat(e.target.value as FileFormat)}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-sm text-[var(--text-primary)]"
              aria-label="File format"
            >
              <option value="CSV">CSV</option>
              <option value="JSON">JSON</option>
              <option value="Parquet">Parquet</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[var(--text-muted)]">
            Dataset Size:{" "}
            <strong className="text-[var(--text-primary)]">{sizeMb} MB</strong>
          </label>
          <input
            type="range"
            min={64}
            max={2048}
            step={64}
            value={sizeMb}
            onChange={(e) => setSizeMb(Number(e.target.value))}
            className="mt-2 w-full accent-[var(--accent-primary)]"
            aria-label="Dataset size in MB"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[var(--text-muted)]">
            Conceptual Chunk Size
          </label>
          <select
            value={chunkSizeMb}
            onChange={(e) => setChunkSizeMb(Number(e.target.value))}
            className="mt-1.5 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-sm text-[var(--text-primary)]"
            aria-label="Chunk size"
          >
            <option value={64}>64 MB chunks</option>
            <option value={128}>128 MB chunks</option>
            <option value={256}>256 MB chunks</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[var(--text-muted)]">
            Conceptual Replication
          </label>
          <div className="mt-1.5 flex gap-2">
            <button
              type="button"
              onClick={() => setReplicationFactor(1)}
              className={`flex-1 rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                replicationFactor === 1
                  ? "border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-primary)]"
                  : "border-[var(--border-subtle)] text-[var(--text-secondary)]"
              }`}
            >
              1x Single Copy
            </button>
            <button
              type="button"
              onClick={() => setReplicationFactor(3)}
              className={`flex-1 rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                replicationFactor === 3
                  ? "border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-primary)]"
                  : "border-[var(--border-subtle)] text-[var(--text-secondary)]"
              }`}
            >
              3x Multi-Zone
            </button>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[var(--text-muted)]">
            Bucket Access Policy
          </label>
          <select
            value={accessMode}
            onChange={(e) => setAccessMode(e.target.value as AccessMode)}
            className="mt-1.5 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-sm text-[var(--text-primary)]"
            aria-label="Bucket access policy"
          >
            <option value="private_iam">Private (IAM Role Required)</option>
            <option value="signed_url">Pre-Signed Temporary URL</option>
            <option value="public_read">Public Read (Open Dataset)</option>
          </select>
        </div>

        <div className="flex items-end">
          <label className="flex w-full cursor-pointer items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)]">
            <span>Client Has Valid Token / Key</span>
            <input
              type="checkbox"
              checked={requesterAuthorized}
              onChange={(e) => setRequesterAuthorized(e.target.checked)}
              className="h-4 w-4 accent-[var(--accent-primary)]"
            />
          </label>
        </div>
      </div>

      {/* Visual Storage Distribution */}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
            <Database className="h-4 w-4 text-[var(--accent-primary)]" />
            <span>Object Metadata</span>
          </div>
          <dl className="mt-3 space-y-1.5 text-xs">
            <div className="flex justify-between gap-2">
              <dt className="text-[var(--text-muted)]">Object Key:</dt>
              <dd className="font-mono text-[var(--text-primary)]">
                {simulation.objectKey}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[var(--text-muted)]">Logical Size:</dt>
              <dd className="font-medium text-[var(--text-primary)]">
                {sizeMb} MB
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[var(--text-muted)]">Stored Footprint:</dt>
              <dd className="font-medium text-[var(--text-primary)]">
                {simulation.totalStoredMb} MB
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[var(--text-muted)]">Parts:</dt>
              <dd className="font-medium text-[var(--text-primary)]">
                {simulation.numChunks}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[var(--text-muted)]">Access Outcome:</dt>
              <dd
                className={`inline-flex items-center gap-1 font-semibold ${
                  simulation.accessAllowed
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-rose-600 dark:text-rose-400"
                }`}
              >
                {accessMode === "public_read" ? (
                  <Globe className="h-3.5 w-3.5" />
                ) : accessMode === "signed_url" ? (
                  <KeyRound className="h-3.5 w-3.5" />
                ) : (
                  <Lock className="h-3.5 w-3.5" />
                )}
                {simulation.accessAllowed ? "200 OK Allowed" : "403 Denied"}
              </dd>
            </div>
          </dl>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 lg:col-span-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
              <Layers className="h-4 w-4 text-[var(--accent-secondary)]" />
              <span>Conceptual Partition & Replication Map</span>
            </div>
            <span className="text-xs text-[var(--text-muted)]">
              Showing {simulation.chunks.length} of {simulation.numChunks}{" "}
              chunk(s)
            </span>
          </div>
          <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {simulation.chunks.map((chunk) => (
              <div
                key={chunk.chunkId}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-2.5 text-xs"
              >
                <div className="font-mono font-semibold text-[var(--text-primary)]">
                  {chunk.chunkId}
                </div>
                <div className="mt-1 text-[var(--text-secondary)]">
                  {chunk.sizeMb} MB · {chunk.primaryZone.split(" ")[0]}
                </div>
                <div className="mt-1.5 flex gap-1">
                  {Array.from({ length: chunk.replicas }).map((_, rIdx) => (
                    <span
                      key={rIdx}
                      className="rounded bg-[var(--accent-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent-primary)]"
                    >
                      R{rIdx + 1}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <StepPlayer
        labId="L02"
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
