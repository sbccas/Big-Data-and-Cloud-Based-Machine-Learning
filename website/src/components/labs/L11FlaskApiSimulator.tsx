import { useCallback, useEffect, useMemo, useState } from "react";
import { Server, Route, Terminal } from "lucide-react";
import { InteractiveLabShell } from "./InteractiveLabShell";
import { StepPlayer, type LabStep } from "./StepPlayer";
import { loadProgress, toggleItemCompletion } from "../../lib/progress";
import {
  predictIrisWithFixture,
  validateIrisFeatures,
  type IrisFixture,
} from "../../lib/irisInference";
import { withBase } from "../../lib/paths";

interface L11Props {
  fixture: IrisFixture;
}

type FlaskEndpoint =
  "GET /health" | "GET /model-info" | "POST /predict" | "POST /predict-batch";

const DEFAULT_PAYLOADS: Record<FlaskEndpoint, string> = {
  "GET /health": "",
  "GET /model-info": "",
  "POST /predict": JSON.stringify(
    {
      sepal_length_cm: 6.2,
      sepal_width_cm: 2.8,
      petal_length_cm: 4.8,
      petal_width_cm: 1.8,
    },
    null,
    2,
  ),
  "POST /predict-batch": JSON.stringify(
    {
      records: [
        {
          sepal_length_cm: 5.1,
          sepal_width_cm: 3.5,
          petal_length_cm: 1.4,
          petal_width_cm: 0.2,
        },
        {
          sepal_length_cm: 6.0,
          sepal_width_cm: 2.9,
          petal_length_cm: 4.5,
          petal_width_cm: 1.5,
        },
      ],
    },
    null,
    2,
  ),
};

export function L11FlaskApiSimulator({ fixture }: L11Props) {
  const [endpoint, setEndpoint] = useState<FlaskEndpoint>("POST /predict");
  const [rawJson, setRawJson] = useState<string>(
    DEFAULT_PAYLOADS["POST /predict"],
  );
  const [modelLoaded, setModelLoaded] = useState<boolean>(true);
  const [stepIndex, setStepIndex] = useState<number>(0);
  const [isCompleted, setIsCompleted] = useState<boolean>(false);

  useEffect(() => {
    const { state } = loadProgress();
    setIsCompleted(state.completedLabs.includes("L11"));
  }, []);

  const simResult = useMemo(() => {
    if (!modelLoaded) {
      return {
        status: 503,
        body: {
          error_code: "SERVICE_UNAVAILABLE",
          message: "Model artifact is not loaded.",
        },
      };
    }
    if (endpoint === "GET /health") {
      return {
        status: 200,
        body: {
          status: "ok",
          model_loaded: true,
          model_version: "iris-logreg-v1.0.0",
        },
      };
    }
    if (endpoint === "GET /model-info") {
      return {
        status: 200,
        body: {
          model_name: fixture.metadata.modelType,
          model_version: "iris-logreg-v1.0.0",
          expected_features: fixture.metadata.featureNames,
          class_labels: fixture.classifier.classes,
          max_batch_size: 100,
        },
      };
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(rawJson);
    } catch {
      return {
        status: 400,
        body: {
          error_code: "MALFORMED_JSON",
          message: "Request body is not valid JSON.",
        },
      };
    }

    const scoreOne = (rec: unknown) => {
      if (typeof rec !== "object" || rec === null || Array.isArray(rec)) {
        return {
          error: {
            status: 400,
            body: {
              error_code: "INVALID_JSON_OBJECT",
              message: "Expected feature dict.",
            },
          },
        };
      }
      const obj = rec as Record<string, unknown>;
      const cols = fixture.metadata.featureNames;
      const extra = Object.keys(obj).filter((k) => !cols.includes(k));
      if (extra.length > 0) {
        return {
          error: {
            status: 400,
            body: {
              error_code: "UNEXPECTED_FIELDS",
              message: "Unexpected field(s) provided.",
              details: { fields: extra },
            },
          },
        };
      }
      const missing = cols.filter((c) => !(c in obj));
      if (missing.length > 0) {
        return {
          error: {
            status: 400,
            body: {
              error_code: "MISSING_FIELDS",
              message: "Missing required Iris feature(s).",
              details: { fields: missing },
            },
          },
        };
      }
      const nums: number[] = [];
      for (const c of cols) {
        const v = obj[c];
        if (typeof v !== "number") {
          return {
            error: {
              status: 400,
              body: {
                error_code: "INVALID_FIELD_TYPE",
                field: c,
                message: "Must be numeric (booleans/strings rejected).",
              },
            },
          };
        }
        nums.push(v);
      }
      const rangeErr = validateIrisFeatures(nums);
      if (rangeErr) {
        return {
          error: {
            status: 422,
            body: { error_code: "OUT_OF_RANGE", message: rangeErr },
          },
        };
      }
      const pred = predictIrisWithFixture(fixture, nums);
      const probMap = Object.fromEntries(
        fixture.classifier.classes.map((cls, i) => [
          cls,
          Number(pred.probabilities[i].toFixed(6)),
        ]),
      );
      return {
        ok: {
          predicted_class: pred.predictedClass,
          probabilities: probMap,
          model_version: "iris-logreg-v1.0.0",
        },
      };
    };

    if (endpoint === "POST /predict") {
      const r = scoreOne(parsed);
      return r.error ?? { status: 200, body: r.ok };
    }

    if (
      typeof parsed !== "object" ||
      parsed === null ||
      !("records" in parsed)
    ) {
      return {
        status: 400,
        body: {
          error_code: "INVALID_BATCH_SCHEMA",
          message: "Expected {'records': [...]}",
        },
      };
    }
    const rawRecs = (parsed as { records: unknown }).records;
    if (!Array.isArray(rawRecs)) {
      return {
        status: 400,
        body: {
          error_code: "INVALID_RECORDS_TYPE",
          message: "Field 'records' must be a list.",
        },
      };
    }
    const recs = rawRecs;
    if (recs.length === 0)
      return {
        status: 400,
        body: { error_code: "EMPTY_BATCH", message: "records list is empty." },
      };
    if (recs.length > 100)
      return {
        status: 422,
        body: {
          error_code: "BATCH_LIMIT_EXCEEDED",
          message: "Max 100 records allowed.",
        },
      };

    const out = [];
    for (let i = 0; i < recs.length; i += 1) {
      const r = scoreOne(recs[i]);
      if (r.error) return r.error;
      out.push({ index: i, ...r.ok });
    }
    return {
      status: 200,
      body: {
        count: out.length,
        predictions: out,
        model_version: "iris-logreg-v1.0.0",
      },
    };
  }, [endpoint, rawJson, modelLoaded, fixture]);

  const handleEndpointChange = (ep: FlaskEndpoint) => {
    setEndpoint(ep);
    setRawJson(DEFAULT_PAYLOADS[ep]);
  };

  const injectSampleError = (kind: "bad_json" | "bool" | "neg") => {
    setEndpoint("POST /predict");
    if (kind === "bad_json") setRawJson("{broken_json");
    else if (kind === "bool")
      setRawJson(
        '{"sepal_length_cm": true, "sepal_width_cm": 3.5, "petal_length_cm": 1.4, "petal_width_cm": 0.2}',
      );
    else
      setRawJson(
        '{"sepal_length_cm": -1.0, "sepal_width_cm": 3.5, "petal_length_cm": 1.4, "petal_width_cm": 0.2}',
      );
  };

  const steps: LabStep[] = useMemo(() => {
    return [
      {
        id: "l11-s1",
        title: "1. Flask App Initialization & Route Dispatch",
        explanation:
          "Flask matches the incoming HTTP method + path against decorators (@app.route(...)) registered on app.",
        codeLines: [
          "app = Flask(__name__)",
          "app.config['MODEL'] = joblib.load('iris_pipeline.joblib')  # Trusted startup load",
          `@app.route("${endpoint.split(" ")[1]}", methods=["${endpoint.split(" ")[0]}"])`,
        ],
        activeLine: 2,
        output: `Matched route handler: ${endpoint} | Model loaded: ${modelLoaded}`,
      },
      {
        id: "l11-s2",
        title: "2. Request Parsing & Strict Schema Validation",
        explanation:
          "View handlers parse JSON with request.get_json(), reject booleans/NaN/missing keys (400/422), and confirm model readiness (503).",
        codeLines: [
          "body = request.get_json(silent=False)",
          "clean = validate_single_record(body)",
          `# Result status: ${simResult.status}`,
        ],
        activeLine: 1,
        output: `Validation -> HTTP ${simResult.status}`,
        challenge: {
          prompt:
            "Why does Flask validation explicitly check `not isinstance(val, bool)` before `isinstance(val, (int, float))`?",
          options: [
            "Because in Python, bool is a subclass of int so True would coerce to 1.0",
            "Because jsonify() crashes on Python floats",
            "Because @app.route only handles GET requests by default",
          ],
          correctIndex: 0,
          feedback:
            "isinstance(True, int) is True in Python! Rejecting booleans explicitly prevents bogus numeric coercion.",
        },
      },
      {
        id: "l11-s3",
        title: "3. Model Invocation & jsonify() Serialization",
        explanation:
          "Valid records invoke our verified Iris model (matching Mini Project 3) and convert probabilities cleanly via float()/str() for jsonify().",
        codeLines: ["return jsonify(response_payload), " + simResult.status],
        activeLine: 0,
        output: JSON.stringify(simResult.body, null, 2),
      },
    ];
  }, [endpoint, modelLoaded, simResult]);

  const handleReset = useCallback(() => {
    setEndpoint("POST /predict");
    setRawJson(DEFAULT_PAYLOADS["POST /predict"]);
    setModelLoaded(true);
    setStepIndex(0);
  }, []);

  const handleComplete = useCallback(() => {
    toggleItemCompletion("completedLabs", "L11", true);
    setIsCompleted(true);
  }, []);

  return (
    <InteractiveLabShell
      labId="L11"
      title="Flask API Simulator"
      subtopics={["4.2.1", "4.2.2", "4.2.3", "4.4.1", "4.4.3"]}
      simulationNotice="Educational browser simulation of Flask routing & validation. Valid /predict and /predict-batch outputs compute genuine TypeScript Iris inference; this static page is not a running Flask server."
      objectives={[
        "Trace Flask(), @app.route(), request, and jsonify() across GET and POST routes",
        "Test malformed JSON (400), boolean spoofing (400), out-of-range floats (422), and unavailable model (503)",
        "Inspect the real local Flask microservice under Mini Project 3",
      ]}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <label
              htmlFor="l11-ep"
              className="block text-xs font-semibold text-[var(--text-muted)]"
            >
              Registered Flask Route
            </label>
            <select
              id="l11-ep"
              aria-label="Flask endpoint"
              value={endpoint}
              onChange={(e) =>
                handleEndpointChange(e.target.value as FlaskEndpoint)
              }
              className="mt-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 font-mono text-xs text-[var(--text-primary)]"
            >
              {(Object.keys(DEFAULT_PAYLOADS) as FlaskEndpoint[]).map((ep) => (
                <option key={ep} value={ep}>
                  {ep}
                </option>
              ))}
            </select>
          </div>
          <label className="mt-4 flex items-center gap-2 text-xs font-medium text-[var(--text-primary)]">
            <input
              type="checkbox"
              checked={modelLoaded}
              onChange={(e) => setModelLoaded(e.target.checked)}
            />
            Trusted Model Loaded (`app.config[&quot;MODEL&quot;]`)
          </label>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => injectSampleError("bad_json")}
            className="rounded border border-[var(--border-subtle)] px-2.5 py-1 text-xs hover:bg-[var(--bg-surface-muted)]"
          >
            Test Malformed JSON
          </button>
          <button
            type="button"
            onClick={() => injectSampleError("bool")}
            className="rounded border border-[var(--border-subtle)] px-2.5 py-1 text-xs hover:bg-[var(--bg-surface-muted)]"
          >
            Test Boolean Guard
          </button>
          <button
            type="button"
            onClick={() => injectSampleError("neg")}
            className="rounded border border-[var(--border-subtle)] px-2.5 py-1 text-xs hover:bg-[var(--bg-surface-muted)]"
          >
            Test Out-of-Range
          </button>
          <a
            href={withBase("projects/mini-project-3/")}
            className="rounded-lg bg-sky-700 px-3 py-1 text-xs font-semibold text-white hover:bg-sky-800"
          >
            Real Python Flask MP03 →
          </a>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
            <Route className="h-4 w-4 text-[var(--accent-primary)]" />
            <span>Request JSON Body (Editable)</span>
          </div>
          {endpoint.startsWith("GET") ? (
            <p className="rounded-lg bg-[var(--bg-surface-muted)] p-3 text-xs text-[var(--text-muted)]">
              GET requests carry no JSON body. Dispatching directly to Flask
              handler.
            </p>
          ) : (
            <textarea
              aria-label="Flask JSON request body"
              rows={7}
              value={rawJson}
              onChange={(e) => setRawJson(e.target.value)}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-code)] p-2.5 font-mono text-xs text-[var(--text-primary)]"
            />
          )}
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
              <Server className="h-4 w-4 text-[var(--accent-secondary)]" />
              <span>jsonify() Response Output</span>
            </span>
            <span
              data-testid="l11-http-status"
              className={`rounded-full px-2.5 py-0.5 font-mono text-xs font-bold text-white ${
                simResult.status === 200 ? "bg-emerald-700" : "bg-rose-700"
              }`}
            >
              HTTP {simResult.status}
            </span>
          </div>
          <pre
            tabIndex={0}
            aria-label="Flask JSON output"
            className="min-h-[10rem] overflow-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-3 font-mono text-xs text-[var(--text-primary)]"
          >
            {JSON.stringify(simResult.body, null, 2)}
          </pre>
          <p className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
            <Terminal className="h-3.5 w-3.5" />
            <span>
              For live Python app.run() on localhost, download Mini Project 3.
            </span>
          </p>
        </div>
      </div>

      <StepPlayer
        labId="L11"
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
