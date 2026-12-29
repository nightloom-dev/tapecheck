import { defineConfig } from "@playwright/test";

/** Needs a running local server: `npx convex dev`. The paid services are replaced by e2e/services.ts. */
export default defineConfig({
  testDir: "e2e",
  globalSetup: "./e2e/setup.ts",
  fullyParallel: true,
  workers: 4,
  timeout: 30_000,
  // A check takes several steps on the server.
  expect: { timeout: 10_000 },
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "line",
  use: {
    baseURL: "http://localhost:5199",
    trace: "retain-on-failure",
    launchOptions: { executablePath: process.env.CHROMIUM_PATH || undefined, args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] },
  },
  webServer: [
    { command: "node e2e/services.ts", port: 4599, reuseExistingServer: false },
    { command: "npx vite", port: 5199, reuseExistingServer: !process.env.CI },
  ],
});
