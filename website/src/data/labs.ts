export interface LabCatalogEntry {
  id: string;
  unit: number;
  title: string;
  subtitle: string;
  subtopics: string[];
  status: "implemented" | "planned";
  facultyApproved: boolean;
  href: string;
  description: string;
}

export const LAB_CATALOG: LabCatalogEntry[] = [
  {
    id: "L01",
    unit: 1,
    title: "Cloud Computing Explorer",
    subtitle:
      "Compare local vs. cloud compute, storage tiers, and elastic scaling",
    subtopics: ["1.1.1", "1.1.2", "1.1.3"],
    status: "implemented",
    facultyApproved: false,
    href: "labs/l01-cloud-computing-explorer/",
    description:
      "Interactive simulator contrasting local workstation limits against AWS, Google Cloud, and Microsoft Azure compute and storage configurations across adjustable dataset workloads.",
  },
  {
    id: "L02",
    unit: 1,
    title: "Cloud Storage Simulator",
    subtitle:
      "Explore object buckets, chunk partitioning, replication, and IAM access",
    subtopics: ["1.2.1", "1.2.2", "1.2.3"],
    status: "implemented",
    facultyApproved: false,
    href: "labs/l02-cloud-storage-simulator/",
    description:
      "Step-by-step visualization of dataset upload, block/object metadata, configurable partitioning and replication concepts, and access-permission checks.",
  },
  {
    id: "L03",
    unit: 1,
    title: "Google Colab and Cloud Dataset Explorer",
    subtitle:
      "Simulated Colab runtime, Drive mounting, os.listdir(), open(), and Pandas loading",
    subtopics: ["1.3.1", "1.3.2", "1.3.3", "1.4.1", "1.4.2", "1.4.3"],
    status: "implemented",
    facultyApproved: false,
    href: "labs/l03-colab-dataset-explorer/",
    description:
      "Browser-based virtual Colab + Google Drive explorer demonstrating drive.mount(), os.listdir(), open(), pd.read_csv(), pd.read_json(), and common path errors without real OAuth credentials.",
  },
  {
    id: "L04",
    unit: 2,
    title: "ML Deployment Workflow Visualizer",
    subtitle:
      "Interactive 8-stage training vs. deployment lifecycle & skew scenarios",
    subtopics: ["2.1.1", "2.1.2", "2.1.3", "2.3.1", "2.3.2", "2.3.3"],
    status: "implemented",
    facultyApproved: false,
    href: "labs/l04-deployment-workflow/",
    description:
      "Step through dataset acquisition, stratified splitting, Pipeline fitting, serialization, restoration, and inference—plus common deployment mistakes like NotFittedError and swapped feature ordering.",
  },
  {
    id: "L05",
    unit: 2,
    title: "Pickle and Joblib Explorer",
    subtitle:
      "Model serialization, compression, metadata & deserialization security",
    subtopics: ["2.2.1", "2.2.2", "2.2.3", "2.4.1", "2.4.2"],
    status: "implemented",
    facultyApproved: false,
    href: "labs/l05-pickle-joblib-explorer/",
    description:
      "Compare Pickle ('wb'/'rb') and Joblib (compress=0 vs. 3) with real locally measured artifact sizes, version compatibility checks, and trusted vs. untrusted security demonstrations.",
  },
  {
    id: "L06",
    unit: 2,
    title: "Prediction and Probability Explorer",
    subtitle:
      "Live Iris StandardScaler().transform(), predict(), predict_proba() & classes_",
    subtopics: ["2.3.2", "2.3.3", "2.4.3"],
    status: "implemented",
    facultyApproved: false,
    href: "labs/l06-prediction-probability-explorer/",
    description:
      "Verified browser replica of our trained Python LogisticRegression pipeline letting students test normal, boundary, and edge Iris inputs and compare predict() against predict_proba().",
  },
  {
    id: "L07",
    unit: 3,
    title: "Big Data Batch Processing Simulator",
    subtitle: "Chunked CSV ingestion vs. full-dataset memory footprint",
    subtopics: ["3.1.1", "3.1.2", "3.1.3", "3.4.1"],
    status: "implemented",
    facultyApproved: false,
    href: "labs/l07-batch-processing-simulator/",
    description:
      "Simulate pandas.read_csv(..., chunksize=...) vs. full loading with adjustable row counts, chunk queues, illustrative memory profiles, partial final chunks, and edge cases.",
  },
  {
    id: "L08",
    unit: 3,
    title: "Feature Scaling Visualizer",
    subtitle: "StandardScaler().transform() vs. incorrect inference refitting",
    subtopics: ["3.2.1", "3.2.2", "3.2.3", "3.4.2"],
    status: "implemented",
    facultyApproved: false,
    href: "labs/l08-feature-scaling-visualizer/",
    description:
      "Experiment with real Scikit-learn Iris training scaler statistics, compare reuse vs. erroneous fit_transform() leakage, and inspect zero-variance feature protection.",
  },
  {
    id: "L09",
    unit: 3,
    title: "Cloud Prediction Pipeline",
    subtitle: "9-stage workflow: fetch, validate, scale, predict, and to_csv()",
    subtopics: ["3.3.1", "3.3.2", "3.3.3", "3.4.3"],
    status: "implemented",
    facultyApproved: false,
    href: "labs/l09-cloud-prediction-pipeline/",
    description:
      "Trace cloud dataset retrieval, schema validation, missing-feature handling, chunked browser-verified Iris prediction, and downloadable prediction CSV export.",
  },
  {
    id: "L10",
    unit: 4,
    title: "HTTP Request and Response Explorer",
    subtitle: "Client-server payloads, headers, and status codes for ML APIs",
    subtopics: ["4.1.1", "4.1.2", "4.1.3", "4.4.2"],
    status: "implemented",
    facultyApproved: false,
    href: "labs/l10-http-request-response-explorer/",
    description:
      "Build GET and POST requests with editable JSON payloads and inspect deterministic API responses across status codes 200, 400, 404, 405, 413, 415, 422, 500, and 503.",
  },
  {
    id: "L11",
    unit: 4,
    title: "Flask API Simulator",
    subtitle:
      "Flask(), @app.route(), request.get_json(), jsonify(), and app.run()",
    subtopics: ["4.2.1", "4.2.2", "4.2.3", "4.4.1", "4.4.3"],
    status: "implemented",
    facultyApproved: false,
    href: "labs/l11-flask-api-simulator/",
    description:
      "Walk through Flask route matching, JSON body validation, real browser-verified Iris model inference, NumPy-to-JSON conversion, and curl / requests.post() generation.",
  },
  {
    id: "L12",
    unit: 4,
    title: "End-to-End Cloud ML Architecture Explorer",
    subtitle: "Trace the 8-stage Unit 1 → Unit 4 CloudML Capstone lifecycle",
    subtopics: ["4.3.1", "4.3.2", "4.3.3"],
    status: "implemented",
    facultyApproved: false,
    href: "labs/l12-end-to-end-architecture-explorer/",
    description:
      "Follow a flower measurement from cloud storage and scaling through Pickle/Joblib model loading, HTTP POST API inference, and persistent prediction storage.",
  },
];
