import { useCallback, useEffect, useMemo, useState } from "react";
import {
  FolderOpen,
  FileSpreadsheet,
  FileJson,
  FileText,
  AlertTriangle,
  HardDrive,
} from "lucide-react";
import { InteractiveLabShell } from "./InteractiveLabShell";
import { StepPlayer, type LabStep } from "./StepPlayer";
import { loadProgress, toggleItemCompletion } from "../../lib/progress";
import { withBase } from "../../lib/paths";

type VirtualFileKey =
  | "cloud_storage_inventory.csv"
  | "cloud_ml_jobs.json"
  | "student_cloud_notes.txt"
  | "missing_dataset.csv";

const VIRTUAL_CSV_ROWS = [
  {
    dataset_id: "DS-001",
    cloud_provider: "AWS S3",
    file_format: "CSV",
    size_mb: "145.2",
    region: "ap-south-1",
  },
  {
    dataset_id: "DS-002",
    cloud_provider: "Google Cloud Storage",
    file_format: "Parquet",
    size_mb: "680.5",
    region: "asia-south1",
  },
  {
    dataset_id: "DS-003",
    cloud_provider: "Azure Blob Storage",
    file_format: "JSON",
    size_mb: "92.4",
    region: "centralindia",
  },
  {
    dataset_id: "DS-004",
    cloud_provider: "Google Drive",
    file_format: "CSV",
    size_mb: "0.01",
    region: "global",
  },
];

const VIRTUAL_JSON_ROWS = [
  {
    job_id: "JOB-101",
    workload: "Batch Feature Ingestion",
    provider: "Google Cloud",
    status: "completed",
  },
  {
    job_id: "JOB-102",
    workload: "Clickstream ETL",
    provider: "AWS",
    status: "completed",
  },
  {
    job_id: "JOB-103",
    workload: "Sensor Anomaly Prep",
    provider: "Microsoft Azure",
    status: "completed",
  },
];

const VIRTUAL_TXT_LINES = [
  "Subject 603: Big Data and Cloud-Based Machine Learning",
  "Unit 1: Cloud Platforms and Big Data Storage",
  "Google Colab mounts Google Drive under /content/drive/MyDrive.",
];

export function L03ColabDatasetExplorer() {
  const [driveMounted, setDriveMounted] = useState<boolean>(true);
  const [selectedFile, setSelectedFile] = useState<VirtualFileKey>(
    "cloud_storage_inventory.csv",
  );
  const [stepIndex, setStepIndex] = useState<number>(0);
  const [isCompleted, setIsCompleted] = useState<boolean>(false);

  useEffect(() => {
    const { state } = loadProgress();
    setIsCompleted(state.completedLabs.includes("L03"));
  }, []);

  const targetPath = `/content/drive/MyDrive/Subject_603/datasets/${selectedFile}`;
  const isMissingFile = selectedFile === "missing_dataset.csv";
  const canRead = driveMounted && !isMissingFile;

  const steps: LabStep[] = useMemo(() => {
    const readCommand = selectedFile.endsWith(".json")
      ? `df = pd.read_json("${targetPath}")`
      : selectedFile.endsWith(".txt")
        ? `with open("${targetPath}", "r", encoding="utf-8") as f:\n    text = f.read()`
        : `df = pd.read_csv("${targetPath}")`;

    const step4Output = !driveMounted
      ? `FileNotFoundError: [Errno 2] No such file or directory: '${targetPath}'\nTip: Run drive.mount('/content/drive') first!`
      : isMissingFile
        ? `FileNotFoundError: [Errno 2] No such file or directory: '${targetPath}'\nCheck spelling using os.listdir('/content/drive/MyDrive/Subject_603/datasets')`
        : selectedFile.endsWith(".json")
          ? `Loaded 8 records from cloud_ml_jobs.json (columns: job_id, workload, provider, compute_tier, ...)`
          : selectedFile.endsWith(".txt")
            ? VIRTUAL_TXT_LINES.join("\n")
            : `Loaded 12 rows x 10 columns from cloud_storage_inventory.csv`;

    return [
      {
        id: "l03-step-1",
        title: "1. Mount Google Drive Inside Colab Runtime",
        explanation:
          "In a real Google Colab session, `drive.mount('/content/drive')` asks for your Google OAuth consent and attaches MyDrive into the Linux container. Here, we simulate that mount safely in the browser.",
        codeLines: [
          `from google.colab import drive`,
          `drive.mount('/content/drive')`,
          `# Simulated mount status: ${driveMounted ? "MOUNTED" : "NOT MOUNTED"}`,
        ],
        activeLine: 1,
        output: driveMounted
          ? "Mounted at /content/drive (simulated virtual Drive)."
          : "Drive is currently UNMOUNTED. Step 2 and Step 4 will demonstrate the resulting path errors!",
      },
      {
        id: "l03-step-2",
        title: "2. Inspect Directory Contents with os.listdir()",
        explanation:
          "Before reading any dataset, verify the exact folder and file names using `os.listdir()` to prevent typos and case-sensitivity errors.",
        codeLines: [
          `import os`,
          `dataset_dir = "/content/drive/MyDrive/Subject_603/datasets"`,
          `files = os.listdir(dataset_dir)`,
          `print(files)`,
        ],
        activeLine: 2,
        output: driveMounted
          ? `['cloud_storage_inventory.csv', 'cloud_ml_jobs.json', 'student_cloud_notes.txt', 'sensor_telemetry_large_sample.csv']`
          : `FileNotFoundError: [Errno 2] No such file or directory: '/content/drive/MyDrive/Subject_603/datasets'`,
        challenge: {
          prompt:
            "Why should you call os.listdir() before pd.read_csv() in a Colab notebook?",
          options: [
            "To verify exact filenames and folder nesting and avoid FileNotFoundError",
            "Because Pandas requires os.listdir() to decrypt CSV columns",
            "To permanently upload local files to AWS S3",
          ],
          correctIndex: 0,
          feedback:
            "Inspecting directory contents confirms exact capitalization, extensions, and mount paths.",
        },
      },
      {
        id: "l03-step-3",
        title: "3. Select Target File & Read Function",
        explanation:
          "Choose `open()` for plain text files, `pd.read_csv()` for tabular CSV files, or `pd.read_json()` for structured JSON records.",
        codeLines: [
          `import pandas as pd`,
          `file_path = "${targetPath}"`,
          ...readCommand.split("\n"),
        ],
        activeLine: 2,
        output: `Prepared command for ${selectedFile} (Drive mounted: ${driveMounted ? "Yes" : "No"})`,
      },
      {
        id: "l03-step-4",
        title: "4. Inspect Loaded Output or Diagnose Path Error",
        explanation: canRead
          ? "The file resolved cleanly and loaded into Python/Pandas."
          : "Notice how either an unmounted Drive or a misspelled filename triggers Python's FileNotFoundError.",
        codeLines: [
          `try:`,
          `    # Execute file read`,
          `    print("Success:", "${selectedFile}")`,
          `except FileNotFoundError as err:`,
          `    print("Error:", err)`,
        ],
        activeLine: canRead ? 2 : 4,
        output: step4Output,
      },
    ];
  }, [driveMounted, selectedFile, targetPath, isMissingFile, canRead]);

  const handleComplete = useCallback(() => {
    toggleItemCompletion("completedLabs", "L03", true);
    setIsCompleted(true);
  }, []);

  const handleReset = useCallback(() => {
    setDriveMounted(true);
    setSelectedFile("cloud_storage_inventory.csv");
    setStepIndex(0);
  }, []);

  return (
    <InteractiveLabShell
      labId="L03"
      title="Google Colab and Cloud Dataset Explorer"
      subtopics={["1.3.1", "1.3.2", "1.3.3", "1.4.1", "1.4.2", "1.4.3"]}
      simulationNotice="Browser simulation of a Google Colab runtime and virtual Google Drive directory tree. It never requests real Google credentials. To run real Colab cells, open the companion notebooks in the Notebooks section."
      objectives={[
        "Simulate mounting Google Drive at /content/drive",
        "Inspect virtual directories with os.listdir()",
        "Preview text, CSV, and JSON loading via open(), read_csv(), and read_json()",
        "Diagnose FileNotFoundError caused by unmounted drives or wrong file paths",
      ]}
    >
      {/* Controls + Virtual Drive Explorer */}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--text-primary)]">
              <HardDrive className="h-4 w-4 text-[var(--accent-primary)]" />
              Virtual Colab State
            </span>
            <button
              type="button"
              onClick={() => setDriveMounted((m) => !m)}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                driveMounted
                  ? "bg-emerald-600/15 text-emerald-900 dark:text-emerald-300"
                  : "bg-rose-600/15 text-rose-900 dark:text-rose-300"
              }`}
            >
              {driveMounted ? "Drive Mounted" : "Drive Unmounted"}
            </button>
          </div>

          <div className="mt-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-3 text-xs">
            <div className="flex items-center gap-1.5 font-mono font-semibold text-[var(--text-primary)]">
              <FolderOpen className="h-4 w-4 text-[var(--accent-primary)]" />
              <span>/content/drive/MyDrive/Subject_603/datasets/</span>
            </div>

            <div className="mt-2.5 space-y-1.5">
              {(
                [
                  {
                    key: "cloud_storage_inventory.csv",
                    label: "cloud_storage_inventory.csv",
                    icon: FileSpreadsheet,
                  },
                  {
                    key: "cloud_ml_jobs.json",
                    label: "cloud_ml_jobs.json",
                    icon: FileJson,
                  },
                  {
                    key: "student_cloud_notes.txt",
                    label: "student_cloud_notes.txt",
                    icon: FileText,
                  },
                  {
                    key: "missing_dataset.csv",
                    label: "missing_dataset.csv (test error)",
                    icon: AlertTriangle,
                  },
                ] as const
              ).map(({ key, label, icon: Icon }) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSelectedFile(key)}
                  className={`flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left font-mono transition ${
                    selectedFile === key
                      ? "bg-sky-700 text-white"
                      : "bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--accent-soft)]/50"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="mt-3 text-xs text-[var(--text-muted)]">
            Companion runnable files:{" "}
            <a
              href={withBase("notebooks/")}
              className="font-semibold text-[var(--accent-primary)] underline"
            >
              View Unit 1 Notebooks
            </a>
          </div>
        </div>

        {/* DataFrame / File Preview */}
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 lg:col-span-2">
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-2">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Virtual Notebook Output Preview
            </h2>
            <span className="font-mono text-xs text-[var(--text-muted)]">
              {targetPath}
            </span>
          </div>

          {!canRead ? (
            <div className="mt-3 rounded-lg border border-rose-500/40 bg-rose-500/10 p-4 text-xs text-rose-800 dark:text-rose-200">
              <p className="font-mono font-semibold">
                FileNotFoundError: [Errno 2] No such file or directory: &apos;
                {targetPath}&apos;
              </p>
              <p className="mt-1">
                {!driveMounted
                  ? "Google Drive is currently unmounted. Toggle 'Drive Mounted' to simulate drive.mount('/content/drive')."
                  : "That file does not exist in the directory. Select a valid file from os.listdir()."}
              </p>
            </div>
          ) : selectedFile === "cloud_storage_inventory.csv" ? (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left font-mono text-xs">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                    <th className="py-1.5 pr-3">dataset_id</th>
                    <th className="py-1.5 pr-3">cloud_provider</th>
                    <th className="py-1.5 pr-3">file_format</th>
                    <th className="py-1.5 pr-3">size_mb</th>
                    <th className="py-1.5">region</th>
                  </tr>
                </thead>
                <tbody>
                  {VIRTUAL_CSV_ROWS.map((r) => (
                    <tr
                      key={r.dataset_id}
                      className="border-b border-[var(--border-subtle)]/50"
                    >
                      <td className="py-1.5 pr-3">{r.dataset_id}</td>
                      <td className="py-1.5 pr-3">{r.cloud_provider}</td>
                      <td className="py-1.5 pr-3">{r.file_format}</td>
                      <td className="py-1.5 pr-3">{r.size_mb}</td>
                      <td className="py-1.5">{r.region}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : selectedFile === "cloud_ml_jobs.json" ? (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left font-mono text-xs">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
                    <th className="py-1.5 pr-3">job_id</th>
                    <th className="py-1.5 pr-3">workload</th>
                    <th className="py-1.5 pr-3">provider</th>
                    <th className="py-1.5">status</th>
                  </tr>
                </thead>
                <tbody>
                  {VIRTUAL_JSON_ROWS.map((r) => (
                    <tr
                      key={r.job_id}
                      className="border-b border-[var(--border-subtle)]/50"
                    >
                      <td className="py-1.5 pr-3">{r.job_id}</td>
                      <td className="py-1.5 pr-3">{r.workload}</td>
                      <td className="py-1.5 pr-3">{r.provider}</td>
                      <td className="py-1.5">{r.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <pre className="mt-3 rounded-lg bg-[var(--bg-surface-muted)] p-3 font-mono text-xs text-[var(--text-primary)]">
              {VIRTUAL_TXT_LINES.join("\n")}
            </pre>
          )}
        </div>
      </div>

      <StepPlayer
        labId="L03"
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
