import { defineConfig } from "astro/config";
import react from "@astrojs/react";
import tailwindcss from "@tailwindcss/vite";

const isProd =
  process.env.BUILD_MODE === "production" ||
  process.env.BUILD_MODE === "candidate";
const siteBase =
  process.env.SITE_BASE ??
  (isProd
    ? "/Big-Data-and-Cloud-Based-Machine-Learning"
    : "/Big-Data-and-Cloud-Based-Machine-Learning");

function excludeRestrictedFacultyPlugin() {
  return {
    name: "exclude-restricted-faculty-assets",
    enforce: "pre",
    resolveId(source) {
      if (!isProd) return null;
      if (source.includes("components/faculty/FacultyReviewCentre")) {
        return "\0excluded-faculty-centre";
      }
      if (source.includes("scripts/generate-review-register")) {
        return "\0excluded-faculty-register";
      }
      return null;
    },
    load(id) {
      if (id === "\0excluded-faculty-centre") {
        return "export default function () { return null; }";
      }
      if (id === "\0excluded-faculty-register") {
        return "export function buildFacultyReviewRegister() { return { records: [], releaseGates: {}, generatedAt: '' }; }";
      }
      return null;
    },
  };
}

export default defineConfig({
  site: "https://sbccas.github.io",
  base: siteBase,
  outDir: process.env.CLOUDML_DIST_DIR || "./dist",
  publicDir: process.env.CLOUDML_PUBLIC_DIR || "./public",
  output: "static",
  trailingSlash: "always",
  integrations: [react()],
  vite: {
    plugins: [tailwindcss(), excludeRestrictedFacultyPlugin()],
    define: {
      "import.meta.env.PUBLIC_BUILD_MODE": JSON.stringify(
        process.env.BUILD_MODE ?? "review"
      ),
    },
  },
  markdown: {
    shikiConfig: {
      theme: "github-dark-high-contrast",
      wrap: true,
    },
  },
});
