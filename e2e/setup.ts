import { execFileSync } from "node:child_process";
import { rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const SERVICES = "http://127.0.0.1:4599";
const ADDRESSES = { FIRECRAWL_URL: SERVICES, ANTHROPIC_BASE_URL: SERVICES, ASSEMBLYAI_TOKEN_URL: `${SERVICES}/v1/token` };

const convex = (...args: string[]) => execFileSync("npx", ["convex", "env", ...args], { encoding: "utf8" });

/** Points the local server at the stand-ins, and back again after the tests. */
export default function setup() {
  const known = convex("list", "--names-only").split("\n");
  const keys = ["FIRECRAWL_API_KEY", "ANTHROPIC_API_KEY", "ASSEMBLYAI_API_KEY"].filter((name) => !known.includes(name));
  const lines = [...Object.entries(ADDRESSES).map(([name, value]) => `${name}=${value}`), ...keys.map((name) => `${name}=stand-in`)];
  const file = join(tmpdir(), `tapecheck-e2e-${process.pid}.env`);
  writeFileSync(file, lines.join("\n"));
  convex("set", "--from-file", file, "--force");
  rmSync(file);
  return () => {
    for (const name of [...Object.keys(ADDRESSES), ...keys]) convex("remove", name);
  };
}
