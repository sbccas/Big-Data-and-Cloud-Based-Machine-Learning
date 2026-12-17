export interface LearningMission {
  id: string;
  unit: number;
  title: string;
  objective: string;
  checklist: string[];
  linkedLessonIds: string[];
  linkedLabIds: string[];
}

export const UNIT1_MISSIONS: LearningMission[] = [
  {
    id: "M1",
    unit: 1,
    title: "Mission 1: Compare Local vs. Cloud Compute",
    objective:
      "Understand why Big Data and ML workloads outgrow a single laptop and compare AWS, Google Cloud, and Microsoft Azure.",
    checklist: [
      "Read Lesson 1.1 (Introduction to Cloud Computing)",
      "Run Lab L01 (Cloud Computing Explorer) across at least two workload sizes",
      "Complete Lesson 1.1 self-check progress",
    ],
    linkedLessonIds: ["1.1"],
    linkedLabIds: ["L01"],
  },
  {
    id: "M2",
    unit: 1,
    title: "Mission 2: Architect Cloud Storage for Datasets",
    objective:
      "Master object storage, distributed concepts, metadata, access permissions, and chunked reading.",
    checklist: [
      "Read Lesson 1.2 (Cloud Storage for Large Datasets)",
      "Complete all steps in Lab L02 (Cloud Storage Simulator)",
      "Review Practical P08 (Chunked CSV processing)",
    ],
    linkedLessonIds: ["1.2"],
    linkedLabIds: ["L02"],
  },
  {
    id: "M3",
    unit: 1,
    title: "Mission 3: Connect Cloud Notebooks to Cloud Data",
    objective:
      "Practice Google Colab concepts, drive.mount(), os.listdir(), open(), read_csv(), and read_json().",
    checklist: [
      "Read Lessons 1.3 and 1.4",
      "Complete Lab L03 (Google Colab and Cloud Dataset Explorer)",
      "Score >= 70% on the Unit 1 Assessment Quiz",
    ],
    linkedLessonIds: ["1.3", "1.4"],
    linkedLabIds: ["L03"],
  },
];

export const UNIT2_MISSIONS: LearningMission[] = [
  {
    id: "M4",
    unit: 2,
    title: "Mission 4: Understand the ML Deployment Lifecycle",
    objective:
      "Distinguish training from deployment inference and recognize common deployment skew errors.",
    checklist: [
      "Read Lesson 2.1 (Introduction to Model Deployment)",
      "Complete all 8 stages of Lab L04 (ML Deployment Workflow Visualizer)",
      "Test a common-mistake scenario inside Lab L04",
    ],
    linkedLessonIds: ["2.1"],
    linkedLabIds: ["L04"],
  },
  {
    id: "M5",
    unit: 2,
    title: "Mission 5: Save and Restore a Machine Learning Model",
    objective:
      "Master Pickle ('wb'/'rb'), Joblib (compression & arrays), schema validation, and deserialization security.",
    checklist: [
      "Read Lessons 2.2 and 2.3",
      "Complete Lab L05 (Pickle & Joblib Explorer)",
      "Inspect Mini Project 1 two-process training and CLI inference scripts",
    ],
    linkedLessonIds: ["2.2", "2.3"],
    linkedLabIds: ["L05"],
  },
  {
    id: "M6",
    unit: 2,
    title: "Mission 6: Master Predictions and Probabilities",
    objective:
      "Contrast predict() with predict_proba() mapped to model.classes_ and pass the Unit 2 Quiz.",
    checklist: [
      "Read Lesson 2.4 (Practical Commands and Functions)",
      "Complete Lab L06 (Prediction & Probability Explorer)",
      "Score >= 70% on the Unit 2 Assessment Quiz",
    ],
    linkedLessonIds: ["2.4"],
    linkedLabIds: ["L06"],
  },
];

export const UNIT3_MISSIONS: LearningMission[] = [
  {
    id: "M7",
    unit: 3,
    title: "Mission 7: Ingest Large Cloud Datasets safely",
    objective:
      "Compare mounted Drive paths, remote CSV ingestion, and chunksize streaming limits without confusing Pandas chunks with Spark clusters.",
    checklist: [
      "Read Lesson 3.1 (Accessing Large Datasets from Cloud)",
      "Run Lab L07 (Big Data Batch Processing Simulator) with partial chunks and 0-row edge cases",
      "Execute Practicals P21–P23 on chunksize streaming and memory profiling",
    ],
    linkedLessonIds: ["3.1"],
    linkedLabIds: ["L07"],
  },
  {
    id: "M8",
    unit: 3,
    title: "Mission 8: Prevent Inference Skew & Data Leakage",
    objective:
      "Validate schema column order, handle NaN/Inf tokens, and understand StandardScaler().transform() vs. illegal refitting.",
    checklist: [
      "Read Lessons 3.2 and 3.3",
      "Test refit vs. reuse and zero-variance safeguards in Lab L08",
      "Trace all 9 stages of Lab L09 (Cloud Prediction Pipeline)",
    ],
    linkedLessonIds: ["3.2", "3.3"],
    linkedLabIds: ["L08", "L09"],
  },
  {
    id: "M9",
    unit: 3,
    title: "Mission 9: Build Atomic Batch Scoring Pipelines",
    objective:
      "Combine read_csv(chunksize), transform(), predict(), apply(), and to_csv() in Mini Project 2 and pass the Unit 3 Quiz.",
    checklist: [
      "Read Lesson 3.4 (Practical Commands and Functions)",
      "Review Mini Project 2 (MP02_Cloud_Batch_Prediction) batch scoring",
      "Score >= 70% on the Unit 3 Assessment Quiz",
    ],
    linkedLessonIds: ["3.4"],
    linkedLabIds: ["L07", "L09"],
  },
];

export const UNIT4_MISSIONS: LearningMission[] = [
  {
    id: "M10",
    unit: 4,
    title: "Mission 10: Decode HTTP ML Prediction Contracts",
    objective:
      "Distinguish APIs from GUIs, GET vs. POST semantics, stateless requests, and status codes 200 through 503.",
    checklist: [
      "Read Lesson 4.1 (Introduction to APIs for Machine Learning)",
      "Test status codes 400, 405, 415, 422, and 503 inside Lab L10",
      "Run Practical P31 on HTTP status code handling",
    ],
    linkedLessonIds: ["4.1"],
    linkedLabIds: ["L10"],
  },
  {
    id: "M11",
    unit: 4,
    title: "Mission 11: Serve ML Models via Flask Endpoints",
    objective:
      "Construct Flask(), @app.route(), request.get_json(silent=True), jsonify(), and explicit NumPy-to-Python casting.",
    checklist: [
      "Read Lessons 4.2 and 4.4",
      "Send live validated JSON requests in Lab L11 (Flask API Simulator)",
      "Explore Mini Project 3 (MP03_Flask_ML_Prediction_API)",
    ],
    linkedLessonIds: ["4.2", "4.4"],
    linkedLabIds: ["L11"],
  },
  {
    id: "M12",
    unit: 4,
    title: "Mission 12: Complete the Cloud-to-API Capstone Loop",
    objective:
      "Connect cloud CSV datasets, serialized pipelines, Flask endpoints, requests.post(), and parity verification, and pass the Unit 4 Quiz.",
    checklist: [
      "Read Lesson 4.3 (Integrating APIs with Cloud Data)",
      "Step through all 8 stages of Lab L12 (End-to-End Architecture Explorer)",
      "Score >= 70% on the Unit 4 Assessment Quiz and explore the Flagship Capstone",
    ],
    linkedLessonIds: ["4.3"],
    linkedLabIds: ["L12"],
  },
];

export const ALL_MISSIONS: LearningMission[] = [
  ...UNIT1_MISSIONS,
  ...UNIT2_MISSIONS,
  ...UNIT3_MISSIONS,
  ...UNIT4_MISSIONS,
];
