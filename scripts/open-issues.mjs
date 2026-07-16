#!/usr/bin/env node
// Phase 2 — Issue opening (ticket 06).
// Opens one GitHub Issue per high-relevance judged entry, via `gh`.
// Skips gracefully (no crash, report still lands) when the repo isn't on
// GitHub or gh isn't authed.
//
// Usage: node scripts/open-issues.mjs <project-path> <judged-entries.json>
// Prints JSON: { opened: [{tech, version, url}], skipped: null | "reason" }

import { readFile } from "node:fs/promises";
import { openIssues } from "./lib/issues.mjs";

const projectPath = process.argv[2];
const judgedPath = process.argv[3];
if (!projectPath || !judgedPath) {
	console.error(
		"Usage: node scripts/open-issues.mjs <project-path> <judged-entries.json>",
	);
	process.exit(2);
}

let judged;
try {
	judged = JSON.parse(await readFile(judgedPath, "utf8"));
} catch (e) {
	console.error(
		`Could not read judged entries from ${judgedPath}: ${e.message}`,
	);
	judged = [];
}

const high = judged.filter((e) => e.tier === "high");
const result = await openIssues(projectPath, high);
console.log(JSON.stringify(result, null, 2));
