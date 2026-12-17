import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  GitBranch,
  PlayCircle,
} from "lucide-react";
import { InteractiveLabShell } from "./InteractiveLabShell";
import { StepPlayer, type LabStep } from "./StepPlayer";
import { loadProgress, toggleItemCompletion } from "../../lib/progress";

type WorkflowScenario =
  | "clean"
  | "unfitted"
  | "swapped_features"
  | "missing_scaler"
  | "missing_dependency";

const STAGES = [
  "1. Dataset Acquisition",
  "2. Data Preparation",
  "3. Train/Test Split",
  "4. Fit Pipeline",
  "5. Evaluate Test Set",
  "6. Serialize Artifact",
  "7. Restore Trusted Model",
  "8. Inference on New Data",
];

const SCENARIO_META: Record<
  WorkflowScenario,
  {
    label: string;
    phaseMode: string;
    riskNote: string;
    errorStepIdx: number | null;
  }
> = {
  clean: {
    label: "Clean End-to-End Pipeline (Recommended)",
    phaseMode: "Training (Steps 1–6) -> Deployment Inference (Steps 7–8)",
    riskNote:
      "Preprocessing and classifier travel together in Pipeline; zero data leakage.",
    errorStepIdx: null,
  },
  unfitted: {
    label: "Mistake: Predict Before Fitting",
    phaseMode: "Inference Attempt Without Fitted State",
    riskNote:
      "Calling predict() on a fresh LogisticRegression() raises NotFittedError.",
    errorStepIdx: 3,
  },
  swapped_features: {
    label: "Mistake: Swapped Feature Order",
    phaseMode: "Inference Skew",
    riskNote:
      "Passing [petal_width, petal_length, ...] into sepal positions silently corrupts predictions.",
    errorStepIdx: 7,
  },
  missing_scaler: {
    label: "Mistake: Missing Preprocessing / Re-fit Scaler",
    phaseMode: "Training-Serving Preprocessing Skew",
    riskNote:
      "Re-fitting StandardScaler on new inputs or passing raw unscaled inputs shifts decision boundaries.",
    errorStepIdx: 7,
  },
  missing_dependency: {
    label: "Mistake: Missing Dependency / Version Skew",
    phaseMode: "Restoration Failure",
    riskNote:
      "Loading a .joblib/.pkl artifact without matching scikit-learn raises ModuleNotFoundError or InconsistentVersionWarning.",
    errorStepIdx: 6,
  },
};

export function L04DeploymentWorkflowVisualizer() {
  const [scenario, setScenario] = useState<WorkflowScenario>("clean");
  const [stepIndex, setStepIndex] = useState<number>(0);
  const [isCompleted, setIsCompleted] = useState<boolean>(false);

  useEffect(() => {
    const { state } = loadProgress();
    setIsCompleted(state.completedLabs.includes("L04"));
  }, []);

  const steps: LabStep[] = useMemo(() => {
    const isUnfitted = scenario === "unfitted";
    const isMissingDep = scenario === "missing_dependency";
    const isSwapped = scenario === "swapped_features";
    const isMissingScaler = scenario === "missing_scaler";

    return [
      {
        id: "l04-s1",
        title: "1. Dataset Acquisition (Training Data)",
        explanation:
          "Load 150 labeled Iris observations with four morphological measurements in centimeters.",
        codeLines: [
          "from sklearn.datasets import load_iris",
          "iris = load_iris(as_frame=False)",
          "FEATURE_COLUMNS = ['sepal_length_cm', 'sepal_width_cm', 'petal_length_cm', 'petal_width_cm']",
          "print('Loaded rows:', len(iris.data))",
        ],
        activeLine: 1,
        output:
          "Loaded 150 rows x 4 features across 3 target classes ['setosa', 'versicolor', 'virginica'].",
      },
      {
        id: "l04-s2",
        title: "2. Data Preparation & Schema Lock",
        explanation:
          "Bind explicit column names and verify numeric types before splitting so training and inference share one contract.",
        codeLines: [
          "import pandas as pd",
          "X = pd.DataFrame(iris.data, columns=FEATURE_COLUMNS)",
          "y = pd.Series([SPECIES[i] for i in iris.target], name='species')",
          "assert not X.isna().any().any()",
        ],
        activeLine: 1,
        output:
          "Schema locked: ['sepal_length_cm', 'sepal_width_cm', 'petal_length_cm', 'petal_width_cm'].",
      },
      {
        id: "l04-s3",
        title: "3. Stratified Train/Test Split (Prevent Data Leakage)",
        explanation:
          "Split into 120 training rows and 30 test rows with random_state=42 BEFORE fitting any scaler.",
        codeLines: [
          "from sklearn.model_selection import train_test_split",
          "X_train, X_test, y_train, y_test = train_test_split(",
          "    X, y, test_size=0.2, stratify=y, random_state=42",
          ")",
        ],
        activeLine: 2,
        output:
          "Train rows: 120 (40 per class) | Held-out Test rows: 30 (10 per class).",
      },
      {
        id: "l04-s4",
        title: "4. Model Training (Fit Pipeline)",
        explanation: isUnfitted
          ? "Simulated Mistake: Skipping pipeline.fit(X_train, y_train) leaves coef_ and mean_ uninitialized."
          : "Fit Pipeline(StandardScaler + LogisticRegression) strictly on X_train and y_train.",
        codeLines: isUnfitted
          ? [
              "model = LogisticRegression(max_iter=500, random_state=42)",
              "# BUG: Forgot model.fit(X_train, y_train)!",
              "model.predict(X_test)",
            ]
          : [
              "pipeline = Pipeline([",
              "    ('scaler', StandardScaler()),",
              "    ('classifier', LogisticRegression(max_iter=500, random_state=42)),",
              "])",
              "pipeline.fit(X_train, y_train)",
            ],
        activeLine: isUnfitted ? 2 : 4,
        output: isUnfitted
          ? "ERROR: sklearn.exceptions.NotFittedError: This LogisticRegression instance is not fitted yet. Call 'fit' before using this estimator."
          : "Fitted StandardScaler (mean_, scale_) and LogisticRegression (coef_, intercept_, classes_) on 120 training rows.",
        challenge: {
          prompt:
            "Why do we fit StandardScaler inside Pipeline on X_train only?",
          options: [
            "To prevent test-set statistics from leaking into training scaling parameters",
            "Because StandardScaler cannot transform test sets",
            "To reduce the CSV row count",
          ],
          correctIndex: 0,
          feedback:
            "Fitting preprocessing strictly on X_train prevents data leakage and ensures identical transformation during deployment.",
        },
      },
      {
        id: "l04-s5",
        title: "5. Evaluate on Held-Out Test Split",
        explanation:
          "Measure generalization accuracy on the 30 unseen test rows before persisting the artifact.",
        codeLines: [
          "from sklearn.metrics import accuracy_score",
          "y_pred = pipeline.predict(X_test)",
          "print('Test Accuracy:', round(accuracy_score(y_test, y_pred), 4))",
        ],
        activeLine: 1,
        output: isUnfitted
          ? "Blocked: Cannot evaluate an unfitted estimator."
          : "Verified Test Accuracy (30 held-out rows): 0.9333.",
      },
      {
        id: "l04-s6",
        title: "6. Model Serialization (Save Trusted Artifact)",
        explanation:
          "Persist the complete fitted Pipeline and companion metadata JSON so a separate process can reuse it without re-fitting.",
        codeLines: [
          "import joblib",
          "joblib.dump(pipeline, 'artifacts/iris_pipeline.joblib', compress=3)",
          "# Save companion metadata: featureNames, classes_, sklearn.__version__",
        ],
        activeLine: 1,
        output: isUnfitted
          ? "Blocked: Saving an unfitted model produces an unusable artifact."
          : "Saved trusted artifact: artifacts/iris_pipeline.joblib (1,171 bytes) + model_metadata.json.",
      },
      {
        id: "l04-s7",
        title: "7. Model Restoration (Separate Deployment Process)",
        explanation: isMissingDep
          ? "Simulated Mistake: Attempting to load a Scikit-learn artifact in an environment missing scikit-learn or with incompatible versions."
          : "In a fresh Python script/process, restore the trusted artifact via joblib.load().",
        codeLines: isMissingDep
          ? [
              "import joblib",
              "# Environment missing scikit-learn package!",
              "model = joblib.load('artifacts/iris_pipeline.joblib')",
            ]
          : [
              "import joblib",
              "deployed_model = joblib.load('artifacts/iris_pipeline.joblib')",
              "print('Ready classes:', list(deployed_model.classes_))",
            ],
        activeLine: isMissingDep ? 2 : 1,
        output: isMissingDep
          ? "ERROR: ModuleNotFoundError: No module named 'sklearn' (Dependency mismatch between training and deployment)."
          : "Restored Pipeline(StandardScaler + LogisticRegression) | classes_=['setosa', 'versicolor', 'virginica'].",
      },
      {
        id: "l04-s8",
        title: "8. Inference on New Unlabeled Inputs",
        explanation: isSwapped
          ? "Simulated Mistake: Swapping [petal_width, petal_length, sepal_width, sepal_length] silently feeds values into wrong weights."
          : isMissingScaler
            ? "Simulated Mistake: Feeding raw unscaled values to a classifier trained on scaled data (or re-fitting scaler on a 1-row batch) distorts predictions."
            : "Validate schema order and generate predict() and predict_proba() outputs cleanly.",
        codeLines: isSwapped
          ? [
              "# BUG: Swapped column order as raw array!",
              "bad_input = [[0.2, 1.4, 3.5, 5.1]]",
              "print('Corrupted prediction:', deployed_model.predict(bad_input))",
            ]
          : isMissingScaler
            ? [
                "# BUG: Re-fit scaler on single row -> zero vector [0, 0, 0, 0]!",
                "z_bad = StandardScaler().fit_transform([[5.1, 3.5, 1.4, 0.2]])",
                "print('Distorted output due to zero-variance single-row fit!')",
              ]
            : [
                "new_df = pd.DataFrame([[5.1, 3.5, 1.4, 0.2]], columns=FEATURE_COLUMNS)",
                "print('predict():', deployed_model.predict(new_df)[0])",
                "print('predict_proba():', deployed_model.predict_proba(new_df).round(4))",
              ],
        activeLine: 1,
        output: isSwapped
          ? "SILENT BUG: Swapped features changed [5.1, 3.5, 1.4, 0.2] (setosa) into distorted feature space! Always validate column names."
          : isMissingScaler
            ? "BUG: Single-row fit_transform() turns [5.1, 3.5, 1.4, 0.2] into [0, 0, 0, 0], discarding training mean/scale!"
            : "predict(): setosa | predict_proba(): [0.9808, 0.0192, 0.0] (Exact parity with Python training pipeline).",
      },
    ];
  }, [scenario]);

  const handleComplete = useCallback(() => {
    toggleItemCompletion("completedLabs", "L04", true);
    setIsCompleted(true);
  }, []);

  const handleReset = useCallback(() => {
    setScenario("clean");
    setStepIndex(0);
  }, []);

  const currentMeta = SCENARIO_META[scenario];

  return (
    <InteractiveLabShell
      labId="L04"
      title="ML Deployment Workflow Visualizer"
      subtopics={["2.1.1", "2.1.2", "2.1.3", "2.3.1", "2.3.2", "2.3.3"]}
      simulationNotice="Safe educational workflow simulator demonstrating all 8 lifecycle stages and common deployment mistakes without executing unsafe operations or modifying local files."
      objectives={[
        "Trace the complete 8-stage ML deployment lifecycle from data acquisition to inference",
        "Distinguish training mode (fit) from deployment mode (transform + predict)",
        "Inspect why NotFittedError, swapped feature order, missing scalers, and missing dependencies break deployment",
        "Verify how Pipeline + metadata prevents training-serving skew",
      ]}
    >
      {/* Scenario Selector */}
      <div className="grid gap-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 md:grid-cols-2">
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
            Workflow Scenario / Common Mistake Simulation
          </label>
          <select
            value={scenario}
            onChange={(e) => {
              setScenario(e.target.value as WorkflowScenario);
              setStepIndex(0);
            }}
            className="mt-2 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)]"
            aria-label="Workflow scenario"
          >
            {(Object.keys(SCENARIO_META) as WorkflowScenario[]).map((key) => (
              <option key={key} value={key}>
                {SCENARIO_META[key].label}
              </option>
            ))}
          </select>
        </div>

        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/60 p-3 text-xs">
          <div className="flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
            {scenario === "clean" ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            ) : (
              <AlertTriangle className="h-4 w-4 text-amber-600" />
            )}
            <span>Active Mode: {currentMeta.phaseMode}</span>
          </div>
          <p className="mt-1 text-[var(--text-secondary)]">
            {currentMeta.riskNote}
          </p>
        </div>
      </div>

      {/* 8-Stage Visual Workflow Grid */}
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
        <div className="mb-3 flex items-center justify-between text-xs">
          <span className="inline-flex items-center gap-1.5 font-bold text-[var(--text-primary)]">
            <GitBranch className="h-4 w-4 text-[var(--accent-primary)]" />
            8-Stage ML Deployment Pipeline
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 font-semibold text-[var(--accent-primary)]">
            <PlayCircle className="h-3.5 w-3.5" />
            {stepIndex <= 5
              ? "Training & Export Phase"
              : "Deployment / Inference Phase"}
          </span>
        </div>

        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {STAGES.map((label, idx) => {
            const isCurrent = idx === stepIndex;
            const isErrorStage = currentMeta.errorStepIdx === idx;
            const isPast = idx < stepIndex;
            return (
              <button
                key={label}
                type="button"
                onClick={() => setStepIndex(idx)}
                className={`rounded-lg border p-2.5 text-left text-xs transition ${
                  isCurrent && isErrorStage
                    ? "border-rose-600 bg-rose-600/15 font-bold text-rose-900 dark:text-rose-200"
                    : isCurrent
                      ? "border-[var(--accent-primary)] bg-[var(--accent-soft)]/60 font-bold text-[var(--accent-primary)]"
                      : isPast
                        ? "border-emerald-500/40 bg-emerald-500/10 text-[var(--text-primary)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/50 text-[var(--text-secondary)]"
                }`}
              >
                <div>{label}</div>
                <div className="mt-1 text-[11px] opacity-80">
                  {idx <= 5 ? "Development / Fit" : "Deployment / Predict"}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <StepPlayer
        labId="L04"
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
