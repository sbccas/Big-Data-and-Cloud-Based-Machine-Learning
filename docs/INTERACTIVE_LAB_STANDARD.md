# Interactive Laboratory Standard (`docs/INTERACTIVE_LAB_STANDARD.md`)

## 1. Educational Purpose

Every interactive laboratory (`L01`–`L12`) must teach through **hands-on manipulation and deterministic step-by-step execution**, never passive animation.

## 2. Reusable Shell & StepPlayer Contract

All labs share `website/src/components/labs/InteractiveLabShell.tsx` and `website/src/components/labs/StepPlayer.tsx`:

- **Explicit Simulation Banner:** Clearly states that the browser experience is a deterministic client-side simulation, not live AWS/GCP/Azure billing or live Google Colab execution.
- **Transport Controls:** Start / Play, Pause, Previous Step, Next Step, Reset, and Playback Speed (`0.75x`, `1x`, `1.5x`).
- **Keyboard Accessibility:** All buttons focusable with clear `aria-label` attributes; `ArrowLeft`/`ArrowRight` step navigation supported when player controls are focused.
- **Synchronized Panels:**
  1. Configurable parameter / scenario inputs.
  2. Synchronized visual state panel (architecture diagram, storage distribution/metadata, or virtual notebook/Drive tree + DataFrame preview).
  3. Highlighted code/command block matching the current execution step.
  4. Step explanation and live output console.
  5. **Predict-the-Next-Step** micro-challenge before revealing or confirming mastery.
  6. Deterministic completion state saved to `LocalStorage` progress (`markLabCompleted`).

## 3. Authorized Catalog

- **Batch A (Closed):** `L01` Cloud Computing Explorer, `L02` Cloud Storage Simulator, `L03` Google Colab and Cloud Dataset Explorer.
- **Batch B (Closed):** `L04` ML Deployment Workflow Visualizer, `L05` Pickle and Joblib Explorer, `L06` Prediction and Probability Explorer.
- **Batch C (Authorized):** `L07` Big Data Batch Processing Simulator, `L08` Feature Scaling Visualizer, `L09` Cloud Prediction Pipeline, `L10` HTTP Request and Response Explorer, `L11` Flask API Simulator, `L12` End-to-End Cloud ML Architecture Explorer.
