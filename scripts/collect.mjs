#!/usr/bin/env node
// Phase 1 — Collect.
// Derives the tech stack (ticket 02), fetches new changelog entries per
// technology (ticket 03), writes candidates.jsonl, bumps lastSeenVersion in
// state.json, and records per-tech errors. Resilient: a broken source is
// reported in-place; other technologies are still collected.
//
// Usage: node scripts/collect.mjs <project-path>

import {
	runCollect,
	defaultFetchers,
	defaultResolve,
} from "./lib/collect-runner.mjs";

const projectPath = process.argv[2];
if (!projectPath) {
	console.error("Usage: node scripts/collect.mjs <project-path>");
	process.exit(2);
}

const { runDir } = await runCollect(projectPath, {
	resolve: defaultResolve,
	fetchers: defaultFetchers,
});
console.log(runDir);
