import fs from "node:fs";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const SCREENSHOT_DIR = path.resolve(
  process.cwd(),
  "..",
  "docs",
  "screenshots",
  "batch-c",
);

test.beforeAll(() => {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
});

async function assertNoSeriousA11y(
  page: import("@playwright/test").Page,
  routeName: string,
) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa"])
    .analyze();
  const critical = results.violations.filter(
    (v) => v.impact === "critical" || v.impact === "serious",
  );
  expect(
    critical,
    `Axe serious/critical violations on ${routeName}: ${JSON.stringify(critical.map((c) => c.id))}`,
  ).toEqual([]);
}

test("home, units 1-4 hubs, lessons 3.1-4.4, pagefind search, mobile & screenshots", async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => consoleErrors.push(err.message));

  // 1. Updated Home page
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Big Data and Cloud-Based Machine Learning",
  );
  await expect(page.locator("main")).toContainText("16 / 16 Lessons");
  await expect(page.locator("main")).toContainText("12 / 12 Labs");
  await assertNoSeriousA11y(page, "home");
  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, "home-desktop.png"),
    fullPage: false,
  });

  // 2. Units 1 & 2 preserved + Units 3 & 4 hubs
  await page.goto("units/unit-1/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Unit 1: Cloud Platforms and Big Data Storage",
  );
  await page.goto("units/unit-2/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Unit 2: Deploying Machine Learning Models",
  );

  await page.goto("units/unit-3/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Unit 3: Integrating ML Models with Cloud Data",
  );
  await assertNoSeriousA11y(page, "unit-3");
  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, "unit-3-index.png"),
    fullPage: false,
  });

  await page.goto("units/unit-4/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Unit 4: Model Access through APIs and Cloud Applications",
  );
  await assertNoSeriousA11y(page, "unit-4");
  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, "unit-4-index.png"),
    fullPage: false,
  });

  // 3. All 4 Unit 3 lessons + all 4 Unit 4 lessons load
  await page.goto("lessons/unit-3/3-1-accessing-large-datasets-from-cloud/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Accessing Large Datasets from Cloud",
  );
  await page.getByTestId("lesson-complete-3.1").click();
  await expect(page.getByTestId("lesson-complete-3.1")).toContainText(
    "Completed",
  );
  await assertNoSeriousA11y(page, "lesson-3.1");
  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, "lesson-3-1-cloud-datasets.png"),
    fullPage: false,
  });

  await page.goto("lessons/unit-3/3-2-data-processing-for-prediction/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Data Processing for Prediction",
  );
  await page.goto("lessons/unit-3/3-3-using-deployed-models-with-cloud-data/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Using Deployed Models with Cloud Data",
  );
  await page.goto("lessons/unit-3/3-4-practical-commands-and-functions/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Practical Commands and Functions",
  );
  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, "lesson-3-4-pandas-scaling.png"),
    fullPage: false,
  });

  await page.goto(
    "lessons/unit-4/4-1-introduction-to-apis-for-machine-learning/",
  );
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Introduction to APIs for Machine Learning",
  );
  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, "lesson-4-1-ml-apis.png"),
    fullPage: false,
  });

  await page.goto("lessons/unit-4/4-2-creating-simple-ml-apis/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Creating Simple ML APIs",
  );
  await page.goto("lessons/unit-4/4-3-integrating-apis-with-cloud-data/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Integrating APIs with Cloud Data",
  );
  await page.goto("lessons/unit-4/4-4-practical-commands-and-functions/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Practical Commands and Functions",
  );
  await page.getByTestId("lesson-complete-4.4").click();
  await expect(page.getByTestId("lesson-complete-4.4")).toContainText(
    "Completed",
  );
  await assertNoSeriousA11y(page, "lesson-4.4");
  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, "lesson-4-4-flask-requests.png"),
    fullPage: false,
  });

  // 4. Pagefind Search across Units 1–4 keywords
  await page.goto("search/");
  const searchInput = page.locator("#site-search-input");
  const queries = [
    { query: "drive.mount", expected: "1-4-practical-commands-and-functions" },
    { query: "joblib", expected: "2-2-model-serialization-techniques" },
    { query: "chunksize", expected: "3-1-accessing-large-datasets-from-cloud" },
    { query: "StandardScaler", expected: "3-2-data-processing-for-prediction" },
    { query: "Flask", expected: "4-2-creating-simple-ml-apis" },
    { query: "jsonify", expected: "4-4-practical-commands-and-functions" },
    {
      query: "requests.post",
      expected: "4-3-integrating-apis-with-cloud-data",
    },
  ];
  for (const q of queries) {
    await searchInput.fill(q.query);
    await expect(
      page.locator(`#search-results a[href*="${q.expected}"]`).first(),
    ).toBeVisible({ timeout: 10_000 });
  }

  // 5. Mobile 390px overflow checks + screenshots
  await page.setViewportSize({ width: 390, height: 844 });
  for (const mobileRoute of [
    "units/unit-3/",
    "units/unit-4/",
    "labs/l07-batch-processing-simulator/",
    "labs/l11-flask-api-simulator/",
    "projects/mini-project-2/",
    "projects/mini-project-3/",
    "projects/capstone/",
    "assessments/",
    "my-learning/",
  ]) {
    await page.goto(mobileRoute);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 2,
    );
    expect(overflow, `Mobile overflow on ${mobileRoute}`).toBe(false);
  }
  await page.goto("units/unit-3/");
  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, "mobile-unit-3.png"),
    fullPage: false,
  });
  await page.goto("projects/capstone/");
  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, "mobile-capstone.png"),
    fullPage: false,
  });

  expect(consoleErrors).toEqual([]);
});

test("unit 2-4 packages, mini projects 2-3 & flagship capstone downloads return HTTP 200", async ({
  page,
  request,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });

  await page.goto("practicals/");
  for (const zipName of [
    "unit-2-practicals-package.zip",
    "unit-3-practicals-package.zip",
    "unit-4-practicals-package.zip",
    "p30_store_prediction_results.py",
    "p40_end_to_end_api_client_csv.py",
    "iris_cloud_batch_1000.csv",
    "iris_api_sample_request.json",
  ]) {
    const href = await page
      .locator(`a[download="${zipName}"]`)
      .getAttribute("href");
    expect(
      (await request.get(new URL(href!, page.url()).toString())).status(),
    ).toBe(200);
  }

  await page.goto("notebooks/");
  for (const nbName of [
    "09_Accessing_Cloud_and_Remote_Datasets.ipynb",
    "16_End_to_End_API_Prediction_Workflow.ipynb",
  ]) {
    const href = await page
      .locator(`a[download="${nbName}"]`)
      .getAttribute("href");
    expect(
      (await request.get(new URL(href!, page.url()).toString())).status(),
    ).toBe(200);
  }

  await page.goto("projects/mini-project-2/");
  await assertNoSeriousA11y(page, "mini-project-2");
  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, "mini-project-2.png"),
    fullPage: false,
  });
  const mp2Zip = await page
    .locator('a[download="mp02-cloud-batch-prediction-package.zip"]')
    .getAttribute("href");
  expect(
    (await request.get(new URL(mp2Zip!, page.url()).toString())).status(),
  ).toBe(200);

  await page.goto("projects/mini-project-3/");
  await assertNoSeriousA11y(page, "mini-project-3");
  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, "mini-project-3.png"),
    fullPage: false,
  });
  const mp3Zip = await page
    .locator('a[download="mp03-flask-ml-prediction-api-package.zip"]')
    .getAttribute("href");
  expect(
    (await request.get(new URL(mp3Zip!, page.url()).toString())).status(),
  ).toBe(200);

  await page.goto("projects/capstone/");
  await assertNoSeriousA11y(page, "capstone");
  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, "flagship-capstone.png"),
    fullPage: false,
  });
  const capZip = await page
    .locator('a[download="capstone-cloud-ml-service-package.zip"]')
    .getAttribute("href");
  expect(
    (await request.get(new URL(capZip!, page.url()).toString())).status(),
  ).toBe(200);
});

test("interactive labs regression L01/L06 and Unit 3 labs L07-L09 + screenshots", async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  await page.setViewportSize({ width: 1280, height: 900 });

  // Regression spot checks L01 & L06
  await page.goto("labs/l01-cloud-computing-explorer/");
  await page.getByLabel("Next step").click();
  await expect(page.getByTestId("step-counter")).toContainText("Step 2 / 4");

  await page.goto("labs/l06-prediction-probability-explorer/");
  await expect(page.getByTestId("l06-predicted-class")).toBeVisible();

  // Lab L07 — Chunked processing, edge case validation, reset
  await page.goto("labs/l07-batch-processing-simulator/");
  await expect(page.getByTestId("l07-chunk-count")).toContainText("4");
  await page.getByLabel("Edge case scenario").selectOption("invalid_chunk");
  await expect(page.getByTestId("l07-error")).toContainText(
    "chunksize must be a positive integer",
  );
  await page.getByLabel("Edge case scenario").selectOption("normal");
  await page.getByLabel("Next step").click();
  await expect(page.getByTestId("step-counter")).toContainText("Step 2 /");
  await assertNoSeriousA11y(page, "lab-l07");
  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, "lab-l07-batch-processing.png"),
    fullPage: false,
  });

  // Lab L08 — StandardScaler reuse vs. refit leakage
  await page.goto("labs/l08-feature-scaling-visualizer/");
  await page
    .getByLabel("Scaling behavior scenario")
    .selectOption("wrong_refit_single");
  await expect(page.getByTestId("l08-z-0")).toContainText("0.0000");
  await page
    .getByLabel("Scaling behavior scenario")
    .selectOption("reuse_training");
  await assertNoSeriousA11y(page, "lab-l08");
  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, "lab-l08-feature-scaling.png"),
    fullPage: false,
  });

  // Lab L09 — Cloud Prediction Pipeline
  await page.goto("labs/l09-cloud-prediction-pipeline/");
  await page.getByLabel("Cloud dataset preset").selectOption("dirty_rows");
  await page.getByLabel("Next step").click();
  await assertNoSeriousA11y(page, "lab-l09");
  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, "lab-l09-cloud-pipeline.png"),
    fullPage: false,
  });

  expect(consoleErrors).toEqual([]);
});

test("Unit 4 labs L10-L12 interactions, dark theme, a11y & screenshots", async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  await page.setViewportSize({ width: 1280, height: 900 });

  // Lab L10 — HTTP Request & Response Explorer
  await page.goto("labs/l10-http-request-response-explorer/");
  await page
    .getByLabel("HTTP status code scenario")
    .selectOption("unprocessable_422");
  await expect(page.getByTestId("l10-status-badge")).toContainText("422");
  await page.getByLabel("HTTP status code scenario").selectOption("ok_predict");
  await assertNoSeriousA11y(page, "lab-l10");
  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, "lab-l10-http-explorer.png"),
    fullPage: false,
  });

  // Lab L11 — Flask API Simulator + Dark Theme screenshot
  await page.goto("labs/l11-flask-api-simulator/");
  await page.getByLabel("Flask endpoint").selectOption("POST /predict");
  await expect(page.getByTestId("l11-http-status")).toContainText("200");
  await page.getByRole("button", { name: "Test Out-of-Range" }).click();
  await expect(page.getByTestId("l11-http-status")).toContainText("422");
  await page.getByLabel("Reset simulation").click();
  await page.getByLabel("Flask endpoint").selectOption("POST /predict");
  await expect(page.getByTestId("l11-http-status")).toContainText("200");
  await assertNoSeriousA11y(page, "lab-l11");
  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, "lab-l11-flask-simulator.png"),
    fullPage: false,
  });

  await page.getByTestId("theme-toggle").click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.waitForTimeout(150);
  await assertNoSeriousA11y(page, "lab-l11-dark");
  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, "dark-theme-lab-l11.png"),
    fullPage: false,
  });
  await page.getByTestId("theme-toggle").click();

  // Lab L12 — End-to-End Architecture Explorer
  await page.goto("labs/l12-end-to-end-architecture-explorer/");
  await page.getByLabel("Sample Iris record").selectOption("IRIS-07");
  await page.getByLabel("Next step").click();
  await assertNoSeriousA11y(page, "lab-l12");
  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, "lab-l12-capstone-explorer.png"),
    fullPage: false,
  });

  expect(consoleErrors).toEqual([]);
});

test("unit 3 & 4 quiz scoring, my-learning missions M1-M12, 16 Passport badges & recovery", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });

  await page.goto("assessments/");
  for (const quizTestId of [
    "quiz-engine-unit-3-quiz",
    "quiz-engine-unit-4-quiz",
  ]) {
    const engine = page.getByTestId(quizTestId);
    await expect(engine).toBeVisible();
    await engine.locator("ol li").first().getByRole("button").nth(1).click();
    await engine.getByTestId("submit-quiz-btn").click();
    await expect(engine.getByTestId("quiz-result-banner")).toContainText(
      "Score:",
    );
  }

  await page.getByTestId("quiz-engine-unit-3-quiz").scrollIntoViewIfNeeded();
  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, "unit-3-quiz.png"),
    fullPage: false,
  });
  await page.getByTestId("quiz-engine-unit-4-quiz").scrollIntoViewIfNeeded();
  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, "unit-4-quiz.png"),
    fullPage: false,
  });

  await page.goto("my-learning/");
  await expect(page.getByTestId("my-learning-dashboard")).toBeVisible();
  await expect(page.getByTestId("my-learning-dashboard")).toContainText("M12");
  await expect(page.getByTestId("my-learning-dashboard")).toContainText("/ 19");
  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, "my-learning-dashboard.png"),
    fullPage: false,
  });

  // Corrupted LocalStorage recovery
  await page.evaluate(() => {
    window.localStorage.setItem("cloudml_lab_progress_v1", "{CORRUPTED");
  });
  await page.reload();
  await expect(page.getByTestId("corruption-recovery-notice")).toBeVisible();
});
