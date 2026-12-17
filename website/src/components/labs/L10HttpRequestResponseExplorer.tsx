import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeftRight, Send, ShieldCheck } from "lucide-react";
import { InteractiveLabShell } from "./InteractiveLabShell";
import { StepPlayer, type LabStep } from "./StepPlayer";
import { loadProgress, toggleItemCompletion } from "../../lib/progress";

type HttpScenarioKey =
  | "ok_health"
  | "ok_predict"
  | "bad_400_json"
  | "not_found_404"
  | "method_405"
  | "too_large_413"
  | "media_415"
  | "unprocessable_422"
  | "server_500"
  | "unavail_503";

const SCENARIOS: Record<
  HttpScenarioKey,
  {
    label: string;
    method: "GET" | "POST";
    endpoint: string;
    contentType: string;
    reqBody: string;
    status: number;
    statusText: string;
    respBody: string;
  }
> = {
  ok_health: {
    label: "200 OK — GET /health",
    method: "GET",
    endpoint: "/health",
    contentType: "none",
    reqBody: "",
    status: 200,
    statusText: "200 OK",
    respBody:
      '{\n  "model_loaded": true,\n  "model_version": "iris-logreg-v1.0.0",\n  "status": "ok"\n}',
  },
  ok_predict: {
    label: "200 OK — POST /predict",
    method: "POST",
    endpoint: "/predict",
    contentType: "application/json",
    reqBody:
      '{\n  "sepal_length_cm": 5.1,\n  "sepal_width_cm": 3.5,\n  "petal_length_cm": 1.4,\n  "petal_width_cm": 0.2\n}',
    status: 200,
    statusText: "200 OK",
    respBody:
      '{\n  "model_version": "iris-logreg-v1.0.0",\n  "predicted_class": "setosa",\n  "probabilities": {\n    "setosa": 0.9808,\n    "versicolor": 0.0192,\n    "virginica": 0.0\n  }\n}',
  },
  bad_400_json: {
    label: "400 Bad Request — Missing Feature",
    method: "POST",
    endpoint: "/predict",
    contentType: "application/json",
    reqBody: '{\n  "sepal_length_cm": 5.1\n}',
    status: 400,
    statusText: "400 Bad Request",
    respBody:
      '{\n  "error_code": "MISSING_FIELDS",\n  "message": "Missing required Iris feature(s)."\n}',
  },
  not_found_404: {
    label: "404 Not Found — Unknown Route",
    method: "GET",
    endpoint: "/unknown-route",
    contentType: "none",
    reqBody: "",
    status: 404,
    statusText: "404 Not Found",
    respBody:
      '{\n  "error_code": "NOT_FOUND",\n  "message": "Requested API endpoint does not exist."\n}',
  },
  method_405: {
    label: "405 Method Not Allowed — GET /predict",
    method: "GET",
    endpoint: "/predict",
    contentType: "none",
    reqBody: "",
    status: 405,
    statusText: "405 Method Not Allowed",
    respBody:
      '{\n  "error_code": "METHOD_NOT_ALLOWED",\n  "message": "HTTP method GET is not allowed for /predict."\n}',
  },
  too_large_413: {
    label: "413 Content Too Large — > 64 KB",
    method: "POST",
    endpoint: "/predict-batch",
    contentType: "application/json",
    reqBody:
      '{\n  "records": ["... 75 KB payload exceeds MAX_CONTENT_LENGTH ..."]\n}',
    status: 413,
    statusText: "413 Content Too Large",
    respBody:
      '{\n  "error_code": "PAYLOAD_TOO_LARGE",\n  "message": "Request body exceeds 64 KB teaching limit."\n}',
  },
  media_415: {
    label: "415 Unsupported Media Type — text/plain",
    method: "POST",
    endpoint: "/predict",
    contentType: "text/plain",
    reqBody: "sepal_length_cm=5.1",
    status: 415,
    statusText: "415 Unsupported Media Type",
    respBody:
      '{\n  "error_code": "UNSUPPORTED_MEDIA_TYPE",\n  "message": "Content-Type must be application/json."\n}',
  },
  unprocessable_422: {
    label: "422 Unprocessable Content — Negative Input",
    method: "POST",
    endpoint: "/predict",
    contentType: "application/json",
    reqBody:
      '{\n  "sepal_length_cm": -1.5,\n  "sepal_width_cm": 3.5,\n  "petal_length_cm": 1.4,\n  "petal_width_cm": 0.2\n}',
    status: 422,
    statusText: "422 Unprocessable Content",
    respBody:
      '{\n  "error_code": "OUT_OF_RANGE",\n  "message": "Feature \'sepal_length_cm\' must lie in (0, 15] cm."\n}',
  },
  server_500: {
    label: "500 Internal Server Error — Masked Error",
    method: "POST",
    endpoint: "/predict",
    contentType: "application/json",
    reqBody:
      '{\n  "sepal_length_cm": 5.1,\n  "sepal_width_cm": 3.5,\n  "petal_length_cm": 1.4,\n  "petal_width_cm": 0.2\n}',
    status: 500,
    statusText: "500 Internal Server Error",
    respBody:
      '{\n  "error_code": "INTERNAL_SERVER_ERROR",\n  "message": "An unexpected internal server error occurred."\n}',
  },
  unavail_503: {
    label: "503 Service Unavailable — Model Not Loaded",
    method: "GET",
    endpoint: "/health",
    contentType: "none",
    reqBody: "",
    status: 503,
    statusText: "503 Service Unavailable",
    respBody: '{\n  "model_loaded": false,\n  "status": "unavailable"\n}',
  },
};

export function L10HttpRequestResponseExplorer() {
  const [scenarioKey, setScenarioKey] = useState<HttpScenarioKey>("ok_predict");
  const [customBody, setCustomBody] = useState<string>(
    SCENARIOS.ok_predict.reqBody,
  );
  const [stepIndex, setStepIndex] = useState<number>(0);
  const [isCompleted, setIsCompleted] = useState<boolean>(false);

  useEffect(() => {
    const { state } = loadProgress();
    setIsCompleted(state.completedLabs.includes("L10"));
  }, []);

  const sc = SCENARIOS[scenarioKey];

  const handleSelectScenario = (key: HttpScenarioKey) => {
    setScenarioKey(key);
    setCustomBody(SCENARIOS[key].reqBody);
  };

  const steps: LabStep[] = useMemo(() => {
    const pyCall =
      sc.method === "GET"
        ? `resp = requests.get("http://127.0.0.1:5000${sc.endpoint}", timeout=5.0)`
        : `resp = requests.post("http://127.0.0.1:5000${sc.endpoint}", json=payload, timeout=5.0)`;

    return [
      {
        id: "l10-s1",
        title: "1. Build Client HTTP Request",
        explanation:
          "Python Requests formats method, path, headers (Content-Type), and JSON body before opening a localhost TCP request with an explicit timeout.",
        codeLines: [
          "import requests",
          pyCall,
          `# Content-Type: ${sc.contentType}`,
        ],
        activeLine: 1,
        output: `Simulated Client -> ${sc.method} http://127.0.0.1:5000${sc.endpoint} (timeout=5.0s)`,
      },
      {
        id: "l10-s2",
        title: "2. Inspect HTTP Status & Response Headers",
        explanation:
          "The server responds with a numeric HTTP status code telling clients cleanly whether the request succeeded (2xx), failed client validation (4xx), or hit a server/dependency issue (5xx).",
        codeLines: [
          "print('Status Code:', resp.status_code)",
          `# Response Status: ${sc.statusText} | Content-Type: application/json`,
        ],
        activeLine: 0,
        output: `HTTP/1.1 ${sc.statusText}\nContent-Type: application/json\n\n${sc.respBody}`,
        challenge: {
          prompt:
            "Which HTTP status code is most specific when JSON syntax is valid, but a client passes Content-Type: text/plain?",
          options: [
            "415 Unsupported Media Type",
            "200 OK",
            "503 Service Unavailable",
          ],
          correctIndex: 0,
          feedback:
            "415 Unsupported Media Type signals the server requires application/json headers.",
        },
      },
      {
        id: "l10-s3",
        title: "3. Handle Errors Safely on the Client",
        explanation:
          "Calling resp.raise_for_status() raises HTTPError cleanly on 4xx/5xx instead of assuming resp.json()['predicted_class'] exists.",
        codeLines: [
          "try:",
          "    resp.raise_for_status()",
          "    data = resp.json()",
          "except requests.exceptions.HTTPError:",
          "    print('Handled API error:', resp.status_code, resp.json())",
        ],
        activeLine: sc.status >= 400 ? 4 : 2,
        output:
          sc.status >= 400
            ? `HTTPError caught cleanly -> status=${sc.status}`
            : `Parsed JSON prediction response cleanly -> status=${sc.status}`,
      },
    ];
  }, [sc]);

  const handleReset = useCallback(() => {
    setScenarioKey("ok_predict");
    setCustomBody(SCENARIOS.ok_predict.reqBody);
    setStepIndex(0);
  }, []);

  const handleComplete = useCallback(() => {
    toggleItemCompletion("completedLabs", "L10", true);
    setIsCompleted(true);
  }, []);

  return (
    <InteractiveLabShell
      labId="L10"
      title="HTTP Request and Response Explorer"
      subtopics={["4.1.1", "4.1.2", "4.1.3", "4.4.2"]}
      simulationNotice="Deterministic offline HTTP request/response simulator matching Mini Project 3 and Capstone error contracts. No external network calls are sent from your browser."
      objectives={[
        "Contrast GET vs POST semantics, headers, and JSON payloads in Python Requests",
        "Interpret all 9 standard ML API status codes (200, 400, 404, 405, 413, 415, 422, 500, 503)",
        "Observe why clients check status codes and set explicit network timeouts",
      ]}
    >
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-[260px] flex-1">
            <label
              htmlFor="l10-scenario"
              className="block text-xs font-semibold text-[var(--text-muted)]"
            >
              HTTP Scenario &amp; Status Code
            </label>
            <select
              id="l10-scenario"
              aria-label="HTTP status code scenario"
              value={scenarioKey}
              onChange={(e) =>
                handleSelectScenario(e.target.value as HttpScenarioKey)
              }
              className="mt-1.5 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-2 text-sm text-[var(--text-primary)]"
            >
              {(Object.keys(SCENARIOS) as HttpScenarioKey[]).map((k) => (
                <option key={k} value={k}>
                  {SCENARIOS[k].label}
                </option>
              ))}
            </select>
          </div>
          <span
            data-testid="l10-status-badge"
            className={`rounded-full px-3 py-1 font-mono text-xs font-bold text-white ${
              sc.status < 300
                ? "bg-emerald-700"
                : sc.status < 500
                  ? "bg-amber-700"
                  : "bg-rose-700"
            }`}
          >
            {sc.statusText}
          </span>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
            <Send className="h-4 w-4 text-[var(--accent-primary)]" />
            <span>Simulated HTTP Request Packet</span>
          </div>
          <p className="font-mono text-xs text-[var(--text-secondary)]">
            {sc.method} http://127.0.0.1:5000{sc.endpoint} HTTP/1.1
          </p>
          <p className="font-mono text-xs text-[var(--text-muted)]">
            Content-Type: {sc.contentType} · timeout=5.0s
          </p>
          <textarea
            aria-label="HTTP JSON request body preview"
            rows={6}
            value={customBody}
            onChange={(e) => setCustomBody(e.target.value)}
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-code)] p-2.5 font-mono text-xs text-[var(--text-primary)]"
          />
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
            <ArrowLeftRight className="h-4 w-4 text-[var(--accent-secondary)]" />
            <span>Simulated HTTP Response Packet</span>
          </div>
          <p className="font-mono text-xs text-[var(--text-secondary)]">
            HTTP/1.1 {sc.statusText}
          </p>
          <p className="font-mono text-xs text-[var(--text-muted)]">
            Content-Type: application/json
          </p>
          <pre
            tabIndex={0}
            aria-label="HTTP JSON response body"
            className="min-h-[8.5rem] overflow-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-2.5 font-mono text-xs text-[var(--text-primary)]"
          >
            {sc.respBody}
          </pre>
          <p className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
            <span>
              Errors never expose raw server stack traces or internal file
              paths.
            </span>
          </p>
        </div>
      </div>

      <StepPlayer
        labId="L10"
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
