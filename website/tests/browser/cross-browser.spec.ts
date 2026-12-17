import { expect, test } from "@playwright/test";

test("critical routes smoke verification across browser engines (home, lesson, L06 inference, L12, exam-prep, ebooks, my-learning)", async ({
  page,
  browserName,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(`${browserName}: ${err.message}`));

  await page.setViewportSize({ width: 1280, height: 800 });

  // 1. Home
  await page.goto("");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Big Data and Cloud-Based Machine Learning",
  );
  await expect(page.locator("main")).toContainText("16 / 16 Lessons");

  // 2. Canonical Lesson
  await page.goto("lessons/unit-2/2-2-model-serialization-techniques/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Model Serialization Techniques",
  );

  // 3. Interactive Lab L06 (Real TypeScript inference)
  await page.goto("labs/l06-prediction-probability-explorer/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Prediction & Probability Explorer",
  );
  await expect(page.locator("main")).toContainText("predict(): setosa");

  // 4. Interactive Lab L12
  await page.goto("labs/l12-end-to-end-architecture-explorer/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "End-to-End",
  );

  // 5. Exam Preparation Centre
  await page.goto("exam-preparation/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Examination Preparation Centre",
  );
  await expect(page.locator("main")).toContainText("Mock Theory Exam 01");

  // 6. Student eBook download page
  await page.goto("ebooks/");
  await expect(page.getByTestId("download-student-ebook-full")).toBeVisible();

  // 7. My Learning + Passport 2.0 + Theme toggle
  await page.goto("my-learning/");
  await expect(page.getByTestId("my-learning-dashboard")).toContainText("/ 19");
  await page.getByTestId("theme-toggle").click();
  await expect(page.locator("html")).toHaveClass(/dark/);

  expect(errors).toEqual([]);
});
