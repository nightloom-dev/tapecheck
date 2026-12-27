import { defineConfig } from "vitest/config";

/** Apart from the tests: this one asks a paid service. */
export default defineConfig({ test: { include: ["evals/measure.ts"], sequence: { concurrent: true }, disableConsoleIntercept: true } });
