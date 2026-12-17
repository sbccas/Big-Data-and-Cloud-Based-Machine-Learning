import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/browser",
  workers: 1,
  timeout: 45_000,
  retries: 0,
  use: {
    baseURL: "http://127.0.0.1:4322/Big-Data-and-Cloud-Based-Machine-Learning/",
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "firefox",
      testMatch: /cross-browser\.spec\.ts/,
      use: { ...devices["Desktop Firefox"] },
    },
    {
      name: "webkit",
      testMatch: /cross-browser\.spec\.ts/,
      use: { ...devices["Desktop Safari"] },
    },
  ],
  webServer: {
    command: "npx astro preview --host 127.0.0.1 --port 4322",
    url: "http://127.0.0.1:4322/Big-Data-and-Cloud-Based-Machine-Learning/",
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
