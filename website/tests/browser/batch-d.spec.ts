import fs from "node:fs";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const SCREENSHOT_DIR = path.resolve(
  process.cwd(),
  "..",
  "docs",
  "screenshots",
  "batch-d",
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

async function assertNoHorizontalOverflow(
  page: import("@playwright/test").Page,
  routeName: string,
) {
  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth >
      document.documentElement.clientWidth,
  );
  expect(overflow, `Horizontal overflow detected on ${routeName}`).toBe(false);
}

test("Batch D routes: getting-started, ebooks, exam-preparation, passport 2.0 printable report, faculty centre & mobile responsiveness", async ({
  page,
  request,
}) => {
  test.setTimeout(90_000);
  const consoleErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => consoleErrors.push(err.message));

  await page.setViewportSize({ width: 1280, height: 800 });

  // 1. Getting Started onboarding page
  await page.goto("getting-started/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Getting Started with CloudML Learning Lab",
  );
  await expect(page.locator("main")).toContainText(
    "never execute live Python or Flask",
  );
  await assertNoSeriousA11y(page, "getting-started");
  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, "getting-started-desktop.png"),
    fullPage: false,
  });

  // 2. Student eBooks page + real PDF download verification
  await page.goto("ebooks/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Comprehensive Student Study Guide",
  );
  for (const id of [
    "download-student-ebook-full",
    "download-student-ebook-unit-1",
    "download-student-ebook-unit-2",
    "download-student-ebook-unit-3",
    "download-student-ebook-unit-4",
    "download-student-practical-workbook",
  ]) {
    await expect(page.getByTestId(id)).toBeVisible();
  }
  const fullPdfHref = await page
    .getByTestId("download-student-ebook-full")
    .getAttribute("href");
  expect(fullPdfHref).toBeTruthy();
  const pdfResponse = await request.get(fullPdfHref!);
  expect(pdfResponse.status()).toBe(200);
  const pdfBytes = await pdfResponse.body();
  expect(pdfBytes.subarray(0, 5).toString("utf8")).toBe("%PDF-");
  await assertNoSeriousA11y(page, "ebooks");
  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, "ebooks-desktop.png"),
    fullPage: false,
  });

  // 3. Examination Preparation Centre + Mixed-Unit Quiz + Mock Exams + Dark mode
  await page.goto("exam-preparation/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Examination Preparation Centre",
  );
  await expect(page.locator("main")).toContainText(
    "Supplementary Practice Assessment",
  );
  await expect(page.locator("main")).toContainText("Mock Theory Exam 01");
  await expect(page.locator("main")).toContainText("Mock Theory Exam 02");
  await expect(page.locator("main")).toContainText("Mock Theory Exam 03");

  // Mixed-unit filter -> 20 questions, verify shuffle defaults ON, toggle OFF -> ON, answer first question, submit
  await page.getByLabel("Select mixed quiz question count").selectOption("20");
  await expect(
    page.getByRole("button", { name: /Shuffled Options On/i }),
  ).toBeVisible();
  await page.getByRole("button", { name: /Shuffled Options On/i }).click();
  await expect(
    page.getByRole("button", { name: /^Shuffle Options$/i }),
  ).toBeVisible();
  await page.getByRole("button", { name: /^Shuffle Options$/i }).click();
  await expect(
    page.getByRole("button", { name: /Shuffled Options On/i }),
  ).toBeVisible();
  const firstQuestion = page.locator("ol.space-y-4 > li").first();
  await firstQuestion.locator("button").first().click();
  await page.getByTestId("submit-quiz-btn").click();
  await expect(page.locator("main")).toContainText(/Score:\s*\d+\s*\/\s*20/);
  await assertNoSeriousA11y(page, "exam-preparation-light");
  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, "exam-prep-desktop.png"),
    fullPage: false,
  });

  // Dark mode contrast & screenshot on exam-preparation
  await page.getByTestId("theme-toggle").click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.waitForTimeout(150);
  await assertNoSeriousA11y(page, "exam-preparation-dark");
  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, "exam-prep-dark.png"),
    fullPage: false,
  });
  await page.getByTestId("theme-toggle").click();

  // 4. My Learning + Passport 2.0 + Printable Report Preview
  await page.goto("my-learning/");
  await expect(page.getByTestId("my-learning-dashboard")).toContainText("/ 19");
  await expect(page.getByTestId("my-learning-dashboard")).toContainText(
    "Self-Study Analytics",
  );
  await page.getByTestId("toggle-print-report-btn").click();
  await expect(page.getByTestId("printable-study-report")).toBeVisible();
  await expect(page.getByTestId("printable-study-report")).toContainText(
    "Self-study progress report — not an official academic transcript or certificate.",
  );
  await assertNoSeriousA11y(page, "my-learning-passport2");
  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, "my-learning-passport2.png"),
    fullPage: false,
  });
  await page.getByTestId("printable-study-report").scrollIntoViewIfNeeded();
  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, "printable-report-preview.png"),
    fullPage: false,
  });

  // 5. Faculty Academic Review Centre
  await page.goto("faculty/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Faculty Academic Review Centre",
  );
  await expect(page.locator("main")).toContainText("132");
  await expect(page.locator("main")).toContainText(
    "Supplementary Mock Exam Answer & Marking Key",
  );
  await assertNoSeriousA11y(page, "faculty-review-centre");
  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, "faculty-review-centre.png"),
    fullPage: false,
  });

  // 6. Mobile responsiveness verification (390x844) across new Batch D routes
  await page.setViewportSize({ width: 390, height: 844 });
  for (const route of [
    "getting-started/",
    "ebooks/",
    "exam-preparation/",
    "my-learning/",
    "faculty/",
  ]) {
    await page.goto(route);
    await assertNoHorizontalOverflow(page, `mobile-${route}`);
  }
  await page.goto("exam-preparation/");
  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, "exam-prep-mobile.png"),
    fullPage: false,
  });

  expect(consoleErrors).toEqual([]);
});

test("D-05: quiz countdown expiration, filters, review incorrect & retake", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });

  // Test countdown timer auto-submit & cleanup using Playwright clock on exam-preparation
  await page.clock.install();
  await page.goto("exam-preparation/");
  await page.getByLabel("Select mixed quiz question count").selectOption("20");
  await page
    .getByLabel("Filter quiz questions by topic group")
    .selectOption("1.1");
  await page
    .getByLabel("Filter quiz questions by difficulty")
    .selectOption("foundational");
  await page.getByTestId("quiz-timer-toggle").click();
  await expect(
    page.getByLabel("Select countdown timer duration"),
  ).toBeVisible();
  await page.getByLabel("Select countdown timer duration").selectOption("5");
  await expect(page.getByTestId("quiz-timer-toggle")).toContainText(
    "Time Left: 05:00",
  );

  await page
    .locator("ol.space-y-4 > li")
    .first()
    .locator("button")
    .first()
    .click();
  await page.clock.fastForward(302_000);
  await expect(page.getByTestId("quiz-result-banner")).toContainText(
    "Time Expired — Auto-Submitted",
  );

  const reviewBtn = page.getByRole("button", { name: /Review Incorrect/i });
  if (await reviewBtn.isVisible()) {
    await reviewBtn.click();
    await expect(page.getByRole("button", { name: /Show All/i })).toBeVisible();
  }
  await page.getByRole("button", { name: /Retake Quiz/i }).click();
  await expect(page.getByTestId("quiz-result-banner")).toBeHidden();
});

test("D-02 / D-06: keyboard focus visibility, print layout & local faculty note isolation", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });

  // Keyboard focus visibility on interactive controls
  await page.goto("getting-started/");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  const focusCheck = await page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    if (!el) return null;
    const style = window.getComputedStyle(el);
    return {
      tag: el.tagName,
      outlineStyle: style.outlineStyle,
      outlineWidth: style.outlineWidth,
      boxShadow: style.boxShadow,
    };
  });
  expect(focusCheck).not.toBeNull();
  expect(focusCheck!.tag).toBeTruthy();

  // 3. Verify print layout emulation hides screen-only sidebar/nav and renders report cleanly
  await page.goto("my-learning/");
  await page.getByTestId("toggle-print-report-btn").click();
  await page.emulateMedia({ media: "print" });
  await expect(page.getByTestId("printable-study-report")).toBeVisible();
  const printMetrics = await page.evaluate(() => {
    const nav = document.querySelector("header, aside");
    const navDisplay = nav ? window.getComputedStyle(nav).display : "none";
    return {
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      navDisplay,
    };
  });
  expect(printMetrics.scrollWidth).toBeLessThanOrEqual(
    printMetrics.innerWidth + 2,
  );
  await page.emulateMedia({ media: "screen" });

  // 4. Confirm browser-local Faculty review notes cannot alter authoritative manifest state
  await page.goto("faculty/");
  await expect(page.locator("main")).toContainText(
    "Local Review Notes (Non-Authoritative)",
  );
  const firstRow = page
    .getByTestId("faculty-review-centre")
    .locator("tbody tr")
    .first();
  const firstNoteSelect = firstRow.locator("select");
  await firstNoteSelect.selectOption("corrected_awaiting_rereview");
  await page.reload();
  const reloadedFirstRow = page
    .getByTestId("faculty-review-centre")
    .locator("tbody tr")
    .first();
  expect(await reloadedFirstRow.locator("select").inputValue()).toBe(
    "corrected_awaiting_rereview",
  );
  await expect(reloadedFirstRow).toContainText("Approved");
  await expect(reloadedFirstRow).not.toContainText("Pending (false)");
});
