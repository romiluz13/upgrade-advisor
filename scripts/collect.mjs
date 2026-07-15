#!/usr/bin/env node
// Phase 1 — Collect.
// Stack derivation (ticket 02) is wired; changelog fetching (ticket 03) is not yet —
// candidates stays empty until then. This creates the run scratch directory,
// writes the resolved tech stack, and an empty candidates list so the full
// Phase 1 → Phase 2 spine is runnable end-to-end.
//
// Usage: node scripts/collect.mjs <project-path>

import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { resolveStack } from "./lib/resolve-stack.mjs";

const projectPath = process.argv[2];
if (!projectPath) {
	console.error("Usage: node scripts/collect.mjs <project-path>");
	process.exit(2);
}

const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const runDir = join(projectPath, ".upgrade-advisor", `run-${stamp}`);
await mkdir(runDir, { recursive: true });

const stack = await resolveStack(projectPath);
await writeFile(join(runDir, "stack.json"), JSON.stringify(stack, null, 2));
await writeFile(join(runDir, "candidates.jsonl"), "");

console.log(runDir);
