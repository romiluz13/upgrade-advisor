#!/usr/bin/env node
// Phase 1 — Collect (stub, ticket 01).
// Stack derivation (ticket 02) and changelog fetching (ticket 03) not yet wired;
// this stub creates the run scratch directory with an empty candidates list so the
// full Phase 1 → Phase 2 spine is runnable end-to-end.
//
// Usage: node scripts/collect.mjs <project-path>

import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

const projectPath = process.argv[2];
if (!projectPath) {
	console.error("Usage: node scripts/collect.mjs <project-path>");
	process.exit(2);
}

const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const runDir = join(projectPath, ".upgrade-advisor", `run-${stamp}`);
await mkdir(runDir, { recursive: true });
await writeFile(join(runDir, "candidates.jsonl"), "");

console.log(runDir);
