#!/usr/bin/env node
// Phase 2 — Report (stub, ticket 01).
// Relevance judgment (ticket 05) not yet wired; this stub reads the candidates
// file and renders an empty "no new updates" report so the full spine is runnable.
//
// Usage: node scripts/report.mjs <project-path> <candidates-path>

import { mkdir, writeFile, readFile } from "node:fs/promises";
import { join } from "node:path";
import { isoWeek } from "./lib/week.mjs";

const projectPath = process.argv[2];
const candidatesPath = process.argv[3];
if (!projectPath || !candidatesPath) {
	console.error(
		"Usage: node scripts/report.mjs <project-path> <candidates-path>",
	);
	process.exit(2);
}

const week = isoWeek();
const reportDir = join(projectPath, ".upgrade-advisor", "reports");
const reportPath = join(reportDir, `${week}.md`);

const raw = await readFile(candidatesPath, "utf8").catch(() => "");
const candidates = raw.split("\n").filter((l) => l.trim()).length;

const body =
	candidates === 0
		? `# Upgrade Advisor — ${week}

No new updates this week.
`
		: `# Upgrade Advisor — ${week}

${candidates} candidate(s) pending relevance judgment (not yet implemented).
`;

await mkdir(reportDir, { recursive: true });
await writeFile(reportPath, body);
console.log(reportPath);
