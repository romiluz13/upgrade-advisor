#!/usr/bin/env node
// Phase 2 — Report.
// Renders the weekly markdown report from judged entries.
//
// Usage (after the agent has judged candidates):
//   node scripts/report.mjs <project-path> <judged-entries.json> [errors.json]
//
// judged-entries.json: array of {
//   tech, version, date, notes, url, tier ("high"|"medium"|"low"|"skipped"),
//   why, upgradePlan: { from, to, manifestLine, breaking } | null
// }
// errors.json: { tech: "source fetch failed" | "no changelog source" }

import { readFile } from "node:fs/promises";
import { join, dirname } from "node:path";
import { renderReport } from "./lib/render-report.mjs";

const projectPath = process.argv[2];
const judgedPath = process.argv[3];
const errorsPath = process.argv[4];
if (!projectPath || !judgedPath) {
	console.error(
		"Usage: node scripts/report.mjs <project-path> <judged-entries.json> [errors.json]",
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
let errors = {};
if (errorsPath) {
	try {
		errors = JSON.parse(await readFile(errorsPath, "utf8"));
	} catch {
		errors = {};
	}
}

// read the seed-run flag written by collect-runner (same run dir as judged entries)
let isSeedRun = false;
try {
	const runDir = dirname(judgedPath);
	const seed = JSON.parse(
		await readFile(join(runDir, "seed-run.json"), "utf8"),
	);
	isSeedRun = !!seed.isSeedRun;
} catch {
	isSeedRun = false;
}

const reportPath = await renderReport(projectPath, judged, errors, {
	isSeedRun,
});
console.log(reportPath);
