import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { expect, test } from "@playwright/test";

const REPO_ROOT = path.resolve(process.cwd(), "..");
const CAPSTONE_DIR = path.join(
  REPO_ROOT,
  "3_Projects_Presentations",
  "Capstone_Project",
  "Cloud_Based_ML_Prediction_Service",
);
const SCREENSHOT_PATH = path.join(
  REPO_ROOT,
  "docs",
  "screenshots",
  "batch-c",
  "capstone-live-flask-ui.png",
);

function resolvePythonBin(): string {
  const winVenv = path.join(REPO_ROOT, ".venv", "Scripts", "python.exe");
  if (fs.existsSync(winVenv)) return winVenv;
  const nixVenv = path.join(REPO_ROOT, ".venv", "bin", "python");
  if (fs.existsSync(nixVenv)) return nixVenv;
  return "python";
}

function getFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      const port = typeof addr === "object" && addr ? addr.port : 0;
      server.close(() => resolve(port));
    });
  });
}

async function waitForFlaskHealth(
  url: string,
  timeoutMs = 25_000,
): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // Server still booting
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`Timed out waiting for Flask service at ${url}`);
}

test("live capstone Flask HTML interface form submission, probability bars, validation error & mobile responsiveness", async ({
  page,
}) => {
  test.setTimeout(60_000);
  const pythonBin = resolvePythonBin();
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "cloudml-cap-ui-"));
  const modelOutDir = path.join(tmpDir, "artifacts");
  let proc: ChildProcess | null = null;

  try {
    // Train fresh trusted artifacts into temporary directory
    execFileSync(
      pythonBin,
      [
        "-c",
        `import sys; sys.path.insert(0, r'${CAPSTONE_DIR.replace(/\\/g, "\\\\")}'); from service_core import train_and_persist_models; train_and_persist_models(r'${modelOutDir.replace(/\\/g, "\\\\")}')`,
      ],
      { cwd: CAPSTONE_DIR, timeout: 25_000 },
    );

    const modelPath = path.join(modelOutDir, "iris_pipeline.joblib");
    const port = await getFreePort();

    proc = spawn(
      pythonBin,
      [
        "api_server.py",
        "--model",
        modelPath,
        "--host",
        "127.0.0.1",
        "--port",
        String(port),
      ],
      {
        cwd: CAPSTONE_DIR,
        stdio: "ignore",
      },
    );

    const baseUrl = `http://127.0.0.1:${port}`;
    await waitForFlaskHealth(`${baseUrl}/health`);

    // 1. Desktop viewport: load Flask-served Jinja2 HTML page
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(`${baseUrl}/`);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "Cloud-Based ML Prediction Service",
    );
    await expect(page.locator("body")).toContainText(
      "Ready (iris-logreg-v1.0.0)",
    );

    // 2. Click Preset: Boundary (IRIS-07) and submit live POST /predict form
    await page
      .getByRole("button", { name: "Preset: Boundary (IRIS-07)" })
      .click();
    await page.getByRole("button", { name: "Run API Prediction" }).click();

    await expect(page.locator("#result")).toContainText(
      "Predicted Class: virginica",
    );
    await expect(page.locator("#result")).toContainText("setosa: 0.18%");
    await expect(page.locator("#result")).toContainText("versicolor: 36.71%");
    await expect(page.locator("#result")).toContainText("virginica: 63.11%");

    fs.mkdirSync(path.dirname(SCREENSHOT_PATH), { recursive: true });
    await page.screenshot({ path: SCREENSHOT_PATH, fullPage: true });

    // 3. Invalid negative measurement triggers clean JSON OUT_OF_RANGE banner (no traceback)
    await page.fill("#sl", "-2.0");
    await page.getByRole("button", { name: "Run API Prediction" }).click();
    await expect(page.locator("#result")).toContainText("OUT_OF_RANGE");
    await expect(page.locator("#result")).not.toContainText("Traceback");

    // 4. Mobile responsiveness at 390px: zero horizontal overflow + clean submit
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole("button", { name: "Preset: Setosa" }).click();
    await page.getByRole("button", { name: "Run API Prediction" }).click();
    await expect(page.locator("#result")).toContainText(
      "Predicted Class: setosa",
    );
    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 2,
    );
    expect(hasOverflow).toBe(false);
  } finally {
    if (proc && !proc.killed) {
      proc.kill();
    }
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
