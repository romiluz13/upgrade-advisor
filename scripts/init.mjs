#!/usr/bin/env node
// upgrade-advisor init — one-command bootstrap.
//
// Creates .upgrade-advisor/ (+ reports/), writes a starter overrides.yml
// (common noise to remove) + config.yml (autoCommit: false), runs the first
// collection (seeds state), and prints the seeding-complete message + the
// cron line to paste. Idempotent: won't clobber an existing overrides.yml
// or state.json.
//
// Usage: node scripts/init.mjs <project-path>

import { mkdir, writeFile, readFile, access } from "node:fs/promises";
import { join } from "node:path";
import { execSync } from "node:child_process";
import {
	runCollect,
	defaultFetchers,
	defaultResolve,
} from "./lib/collect-runner.mjs";

const projectPath = process.argv[2];
if (!projectPath) {
	console.error("Usage: node scripts/init.mjs <project-path>");
	process.exit(2);
}

const uaDir = join(projectPath, ".upgrade-advisor");
const reportsDir = join(uaDir, "reports");
const overridesPath = join(uaDir, "overrides.yml");
const configPath = join(uaDir, "config.yml");
const statePath = join(uaDir, "state.json");

const STARTER_OVERRIDES = `remove:
  - @types/node
  - @types/react
  - @types/react-dom
  - eslint
  - prettier
`;

const STARTER_CONFIG = `autoCommit: false
trackSkills: true
`;

await mkdir(reportsDir, { recursive: true });

// Write starter files — idempotent (skip if already present)
if (await fileExists(overridesPath)) {
	console.log("ℹ overrides.yml already exists — keeping your edits.");
} else {
	await writeFile(overridesPath, STARTER_OVERRIDES);
	console.log(
		"✓ wrote starter overrides.yml (common noise removed: @types/*, eslint, prettier)",
	);
}

if (await fileExists(configPath)) {
	console.log("ℹ config.yml already exists — keeping your edits.");
} else {
	await writeFile(configPath, STARTER_CONFIG);
	console.log(
		"✓ wrote starter config.yml (autoCommit: false, trackSkills: true)",
	);
}

// Run the first collection (seeds state) — skip if state.json already exists
if (await fileExists(statePath)) {
	console.log(
		"ℹ state.json already exists — skipping seed run (use the skill to collect).",
	);
} else {
	console.log("→ running first collection (seeding baseline)...");
	await runCollect(projectPath, {
		resolve: defaultResolve,
		fetchers: defaultFetchers,
	});
	console.log("✓ baseline seeded — latest version of each tech recorded.");
}

// Detect pi path for the cron line
let piPath;
try {
	piPath = execSync("which pi", { encoding: "utf8" }).trim();
} catch {
	piPath = "/full/path/to/pi";
}

console.log("");
console.log(
	"🌱 Setup complete! First run seeded the baseline (no candidates by design).",
);
console.log(
	"   Check back next week for real deltas, or run the skill again anytime.",
);
console.log("");
console.log("Set up the weekly cron (paste into `crontab -e`):");
console.log(
	`  0 9 * * 1 cd ${projectPath} && ${piPath} -p "/skill:upgrade-advisor ." >> /tmp/upgrade-advisor.log 2>&1`,
);
console.log("");
console.log("Or run on demand:");
console.log(`  cd ${projectPath} && ${piPath} -p "/skill:upgrade-advisor ."`);

async function fileExists(path) {
	try {
		await access(path);
		return true;
	} catch {
		return false;
	}
}
