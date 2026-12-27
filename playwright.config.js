import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests",
  testMatch: "*.spec.js",
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:3187",
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
  },
  webServer: {
    command: "node server.js",
    url: "http://127.0.0.1:3187/health",
    env: {
      PORT: "3187",

      STEP_MS: "2800",
      FAST: "1",
      GENIE_MODEL: "",
    },
  },
});
