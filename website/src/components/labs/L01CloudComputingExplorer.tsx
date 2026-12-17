import { useCallback, useEffect, useMemo, useState } from "react";
import { Cpu, HardDrive, Cloud, Server, Gauge } from "lucide-react";
import { InteractiveLabShell } from "./InteractiveLabShell";
import { StepPlayer, type LabStep } from "./StepPlayer";
import { loadProgress, toggleItemCompletion } from "../../lib/progress";

type CloudProvider = "AWS" | "Google Cloud" | "Microsoft Azure";
type EnvironmentMode = "local" | "cloud_vm" | "cloud_distributed";

const PROVIDER_MAP: Record<
  CloudProvider,
  { compute: string; storage: string; notebook: string; strength: string }
> = {
  AWS: {
    compute: "Amazon EC2 / SageMaker Studio",
    storage: "Amazon S3",
    notebook: "SageMaker Notebooks",
    strength: "Broad enterprise compute families and mature S3 ecosystem",
  },
  "Google Cloud": {
    compute: "Compute Engine / Vertex AI Workbench",
    storage: "Google Cloud Storage (GCS)",
    notebook: "Google Colab / Vertex Notebooks",
    strength:
      "Seamless Colab integration, TPU/GPU runtimes, BigQuery analytics",
  },
  "Microsoft Azure": {
    compute: "Azure Virtual Machines / Azure ML Compute",
    storage: "Azure Blob Storage",
    notebook: "Azure ML Studio Notebooks",
    strength: "Tight enterprise identity (Entra ID) and hybrid cloud tooling",
  },
};

export function L01CloudComputingExplorer() {
  const [datasetGb, setDatasetGb] = useState<number>(25);
  const [provider, setProvider] = useState<CloudProvider>("Google Cloud");
  const [environment, setEnvironment] = useState<EnvironmentMode>("cloud_vm");
  const [stepIndex, setStepIndex] = useState<number>(0);
  const [isCompleted, setIsCompleted] = useState<boolean>(false);

  useEffect(() => {
    const { state } = loadProgress();
    setIsCompleted(state.completedLabs.includes("L01"));
  }, []);

  const metrics = useMemo(() => {
    const localRamGb = 8;
    const willLocalOom = datasetGb > localRamGb * 0.75;
    const throughputMbps =
      environment === "local" ? 120 : environment === "cloud_vm" ? 650 : 1800;
    const estimatedSeconds = Math.max(
      2,
      Math.round((datasetGb * 1024) / throughputMbps),
    );
    const computeLabel =
      environment === "local"
        ? "Local Laptop (8 GB RAM, 4 CPU cores)"
        : environment === "cloud_vm"
          ? `${PROVIDER_MAP[provider].compute} (32 GB RAM, T4 GPU)`
          : `${PROVIDER_MAP[provider].compute} Cluster (4 Nodes, 128 GB RAM)`;

    return {
      localRamGb,
      willLocalOom,
      throughputMbps,
      estimatedSeconds,
      computeLabel,
      storageLabel:
        environment === "local"
          ? "Local SSD (Fixed capacity, single-machine)"
          : `${PROVIDER_MAP[provider].storage} (Elastic object storage)`,
    };
  }, [datasetGb, provider, environment]);

  const steps: LabStep[] = useMemo(() => {
    const providerInfo = PROVIDER_MAP[provider];
    return [
      {
        id: "l01-step-1",
        title: "1. Inspect Dataset Workload & Infrastructure Choice",
        explanation: `You selected a ${datasetGb} GB dataset running on ${metrics.computeLabel} with ${metrics.storageLabel}.`,
        codeLines: [
          `workload_gb = ${datasetGb}`,
          `environment = "${environment}"`,
          `cloud_provider = "${provider}"`,
          `storage_service = "${providerInfo.storage}"`,
        ],
        activeLine: 0,
        output: `Configured ${datasetGb} GB workload.\nTarget compute: ${metrics.computeLabel}\nTarget storage: ${metrics.storageLabel}`,
      },
      {
        id: "l01-step-2",
        title: "2. Evaluate Memory & Scalability Constraints",
        explanation:
          environment === "local" && metrics.willLocalOom
            ? "A standard 8 GB laptop cannot hold the entire dataset in memory at once without chunking or swapping."
            : "Cloud environments let you scale RAM/GPUs elastically on demand instead of buying permanent hardware.",
        codeLines: [
          `local_ram_gb = ${metrics.localRamGb}`,
          `if environment == "local" and workload_gb > 6:`,
          `    print("Warning: High risk of MemoryError / disk thrashing")`,
          `else:`,
          `    print("Elastic capacity allocated via", cloud_provider)`,
        ],
        activeLine: environment === "local" && metrics.willLocalOom ? 2 : 4,
        output:
          environment === "local" && metrics.willLocalOom
            ? `ALERT: ${datasetGb} GB exceeds safe in-memory capacity of an ${metrics.localRamGb} GB local workstation.`
            : `OK: ${metrics.computeLabel} provisions sufficient memory and elastic storage (${providerInfo.storage}).`,
        challenge: {
          prompt:
            "Why do Data Science teams prefer cloud computing for sporadic heavy ML training?",
          options: [
            "Because laptops never have Python installed",
            "On-demand elasticity avoids paying for idle peak hardware 24/7",
            "Cloud servers eliminate the need for data cleaning",
          ],
          correctIndex: 1,
          feedback:
            "On-demand elasticity lets teams rent GPUs/large RAM only during training bursts and release them afterward.",
        },
      },
      {
        id: "l01-step-3",
        title: "3. Compare Throughput & Cloud Platform Services",
        explanation: `Illustrative conceptual comparison for ${provider}: ${providerInfo.strength}.`,
        codeLines: [
          `compute = "${providerInfo.compute}"`,
          `notebook = "${providerInfo.notebook}"`,
          `illustrative_read_sec = ${metrics.estimatedSeconds}`,
          `print(f"Estimated scan window: ~{illustrative_read_sec}s (illustrative)")`,
        ],
        activeLine: 2,
        output: `Provider: ${provider}\nNotebook service: ${providerInfo.notebook}\nIllustrative conceptual scan time: ~${metrics.estimatedSeconds}s (educational estimate only, not an official SLA/benchmark).`,
      },
      {
        id: "l01-step-4",
        title: "4. Elasticity & Cost-Awareness Takeaway",
        explanation:
          "In real cloud ML workflows, separate persistent dataset storage (S3 / GCS / Azure Blob / Drive) from temporary compute instances so you can shut down compute without losing data.",
        codeLines: [
          `# Best Practice: Decouple Storage from Compute`,
          `dataset_uri = "${providerInfo.storage}://ml-datasets/unit1/"`,
          `terminate_idle_compute(after_minutes=30)`,
          `print("Data preserved safely in cloud object storage.")`,
        ],
        activeLine: 1,
        output:
          "Lab L01 complete! Key principle: Decouple persistent cloud storage from elastic, on-demand compute.",
      },
    ];
  }, [datasetGb, provider, environment, metrics]);

  const handleComplete = useCallback(() => {
    toggleItemCompletion("completedLabs", "L01", true);
    setIsCompleted(true);
  }, []);

  const handleReset = useCallback(() => {
    setDatasetGb(25);
    setProvider("Google Cloud");
    setEnvironment("cloud_vm");
    setStepIndex(0);
  }, []);

  return (
    <InteractiveLabShell
      labId="L01"
      title="Cloud Computing Explorer"
      subtopics={["1.1.1", "1.1.2", "1.1.3"]}
      simulationNotice="Educational simulation using illustrative conceptual throughput and memory figures. It does not represent live cloud billing, pricing quotes, or official provider benchmarks."
      objectives={[
        "Contrast fixed local hardware against elastic cloud compute & storage",
        "Compare equivalent services across AWS, Google Cloud, and Microsoft Azure",
        "Observe how dataset growth triggers memory bottlenecks locally",
        "Understand why cloud workflows decouple storage from compute",
      ]}
    >
      {/* Controls */}
      <div className="grid gap-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 md:grid-cols-3">
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
            Dataset Workload Size:{" "}
            <strong className="text-[var(--text-primary)]">
              {datasetGb} GB
            </strong>
          </label>
          <input
            type="range"
            min={1}
            max={250}
            value={datasetGb}
            onChange={(e) => setDatasetGb(Number(e.target.value))}
            className="mt-2 w-full accent-[var(--accent-primary)]"
            aria-label="Dataset workload size in GB"
          />
          <div className="mt-1 flex justify-between text-[11px] text-[var(--text-muted)]">
            <span>1 GB</span>
            <span>50 GB</span>
            <span>250 GB</span>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
            Execution Environment
          </label>
          <select
            value={environment}
            onChange={(e) => setEnvironment(e.target.value as EnvironmentMode)}
            className="mt-2 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)]"
            aria-label="Execution environment"
          >
            <option value="local">Local Workstation (8 GB RAM)</option>
            <option value="cloud_vm">Cloud Compute VM / Colab GPU</option>
            <option value="cloud_distributed">Distributed Cloud Cluster</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
            Cloud Platform Reference
          </label>
          <select
            value={provider}
            onChange={(e) => setProvider(e.target.value as CloudProvider)}
            className="mt-2 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)]"
            aria-label="Cloud provider"
          >
            <option value="Google Cloud">Google Cloud (GCP)</option>
            <option value="AWS">Amazon Web Services (AWS)</option>
            <option value="Microsoft Azure">Microsoft Azure</option>
          </select>
        </div>
      </div>

      {/* Live Conceptual Architecture Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
            <Cpu className="h-4 w-4 text-[var(--accent-primary)]" />
            <span>Compute Tier</span>
          </div>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            {metrics.computeLabel}
          </p>
          <p className="mt-2 text-xs font-medium text-[var(--text-muted)]">
            Memory Status:{" "}
            <span
              className={
                environment === "local" && metrics.willLocalOom
                  ? "text-rose-600 dark:text-rose-400"
                  : "text-emerald-600 dark:text-emerald-400"
              }
            >
              {environment === "local" && metrics.willLocalOom
                ? "Local RAM Bottleneck Risk"
                : "Sufficient Elastic Capacity"}
            </span>
          </p>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
            <HardDrive className="h-4 w-4 text-[var(--accent-secondary)]" />
            <span>Storage Layer</span>
          </div>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            {metrics.storageLabel}
          </p>
          <p className="mt-2 text-xs text-[var(--text-muted)]">
            Persistence survives compute shutdown in cloud object storage.
          </p>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
            <Gauge className="h-4 w-4 text-[var(--accent-primary)]" />
            <span>Illustrative Throughput</span>
          </div>
          <p className="mt-2 text-2xl font-bold text-[var(--text-primary)]">
            ~{metrics.estimatedSeconds}s
          </p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Conceptual read estimate at ~{metrics.throughputMbps} MB/s
            (illustrative only).
          </p>
        </div>
      </div>

      {/* Multi-Cloud Equivalence Table */}
      <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
        <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
          <Cloud className="h-4 w-4 text-[var(--accent-primary)]" />
          <span>Syllabus 1.1.3 — Equivalent Cloud Services Comparison</span>
        </div>
        <table className="w-full text-left text-xs sm:text-sm">
          <thead>
            <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
              <th className="py-2 pr-3">Provider</th>
              <th className="py-2 pr-3">Compute / ML Service</th>
              <th className="py-2 pr-3">Object Storage</th>
              <th className="py-2">Notebook Service</th>
            </tr>
          </thead>
          <tbody>
            {(Object.keys(PROVIDER_MAP) as CloudProvider[]).map((p) => (
              <tr
                key={p}
                className={`border-b border-[var(--border-subtle)]/60 ${
                  p === provider ? "bg-[var(--accent-soft)]/35 font-medium" : ""
                }`}
              >
                <td className="py-2 pr-3 text-[var(--text-primary)]">
                  <span className="inline-flex items-center gap-1.5">
                    <Server className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                    {p}
                  </span>
                </td>
                <td className="py-2 pr-3 text-[var(--text-secondary)]">
                  {PROVIDER_MAP[p].compute}
                </td>
                <td className="py-2 pr-3 text-[var(--text-secondary)]">
                  {PROVIDER_MAP[p].storage}
                </td>
                <td className="py-2 text-[var(--text-secondary)]">
                  {PROVIDER_MAP[p].notebook}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <StepPlayer
        labId="L01"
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
