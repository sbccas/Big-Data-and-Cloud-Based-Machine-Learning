import { spawn } from "node:child_process";
import { syncPublicResources } from "./sync-public-resources.mjs";

const mode = process.argv[2] ?? "review";
const syncResult = syncPublicResources(mode);
console.log(
  `[dev] Synced ${syncResult.copiedCount} downloadable resource(s) for '${mode}' mode.`,
);

const env = {
  ...process.env,
  BUILD_MODE: mode,
};

console.log(
  `[dev] Launching CloudML Learning Lab in '${mode}' mode at http://localhost:4321/Big-Data-and-Cloud-Based-Machine-Learning/`,
);

const child = spawn("npx", ["astro", "dev"], {
  stdio: "inherit",
  shell: process.platform === "win32",
  env,
});

child.on("exit", (code) => {
  process.exit(code ?? 0);
});
