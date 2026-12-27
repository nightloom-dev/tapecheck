// Keeps the map in docs/architecture/ARCHITECTURE.md true: who may import whom, and no file past 300 lines.
import { globSync, readFileSync } from "node:fs";
import { dirname, join, normalize } from "node:path";

const MAY_IMPORT = {
  core: ["core"],
  "convex/archive": ["core", "convex/archive", "convex/_generated"],
  "convex/reading": ["core", "convex/reading", "convex/_generated"],
  "convex/visitors": ["core", "convex/visitors", "convex/_generated"],
  "convex/listening": ["core", "convex/listening", "convex/reading", "convex/visitors", "convex/_generated", "convex/sample.ts"],
  "convex/checks": ["core", "convex/checks", "convex/archive", "convex/reading", "convex/visitors", "convex/_generated", "convex/schema.ts", "convex/sample.ts"],
  web: ["core", "web", "convex/_generated"],
};
const LONGEST = 300;

const problems = [];
for (const file of globSync("{core,convex,web}/**/*.{ts,tsx}", { exclude: ["convex/_generated/**"] })) {
  const text = readFileSync(file, "utf8");
  const length = text.split("\n").length;
  if (length > LONGEST) problems.push(`${file}: ${length} lines, split it by meaning (limit ${LONGEST})`);
  const home = Object.keys(MAY_IMPORT).find((folder) => file.startsWith(`${folder}/`));
  if (!home) continue;
  for (const [, target] of text.matchAll(/(?:from|import)\s*\(?["']([^"']+)["']/g)) {
    const relative = target.startsWith(".");
    if (!relative && home === "core") problems.push(`${file}: core imports the package ${target}`);
    if (!relative) continue;
    const path = normalize(join(dirname(file), target));
    const allowed = MAY_IMPORT[home].some((place) => path === place || path === place.replace(/\.ts$/, "") || path.startsWith(`${place}/`));
    if (!allowed) problems.push(`${file}: may not import ${path}`);
  }
}
if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log("Boundaries hold.");
