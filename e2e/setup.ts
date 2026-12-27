import { execFile } from "node:child_process";
import { rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

const SERVICES = "http://127.0.0.1:4599";
const LIMIT = "DAILY_CREDIT_LIMIT";
const ADDRESSES = { FIRECRAWL_URL: SERVICES, ANTHROPIC_BASE_URL: SERVICES, ASSEMBLYAI_TOKEN_URL: `${SERVICES}/v1/token` };

const run = async (...args: string[]) => (await promisify(execFile)("npx", ["convex", ...args])).stdout;
const convex = (...args: string[]) => run("env", ...args);

async function set(values: Record<string, string>) {
  const file = join(tmpdir(), `tapecheck-e2e-${process.pid}.env`);
  writeFileSync(file, Object.entries(values).map(([name, value]) => `${name}=${value}`).join("\n"));
  await convex("set", "--from-file", file, "--force");
  rmSync(file);
}

/** Points the local server at the stand-ins, and back again after the tests. Their searches are free, so the day has no limit. */
export default async function setup() {
  const known = (await convex("list", "--names-only")).split("\n");
  const limit = known.includes(LIMIT) ? (await convex("get", LIMIT)).trim() : null;
  const keys = ["FIRECRAWL_API_KEY", "ANTHROPIC_API_KEY", "ASSEMBLYAI_API_KEY"].filter((name) => !known.includes(name));
  await set({ ...ADDRESSES, [LIMIT]: "1000000", ...Object.fromEntries(keys.map((name) => [name, "stand-in"])) });
  // A day of test runs would use up the day's limits.
  await run("run", "--component", "rateLimiter", "lib:clearAll", "{}");
  return async () => {
    // One by one: the local server refuses two changes of its settings at the same time.
    for (const name of [...Object.keys(ADDRESSES), ...keys, ...(limit ? [] : [LIMIT])]) await convex("remove", name);
    if (limit) await set({ [LIMIT]: limit });
  };
}
