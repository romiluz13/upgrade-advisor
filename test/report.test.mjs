// Test seam (pre-agreed in spec Testing Decisions): report.mjs given a project
// path (and the candidates path from collect) writes the weekly markdown report.
// Stub behavior (ticket 01): empty candidates → "no new updates" report with the
// mandatory badge + ISO-week filename.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const SKILL_DIR = fileURLToPath(new URL("..", import.meta.url));

const run = (script, args) =>
	execFileSync("node", [join(SKILL_DIR, "scripts", script), ...args], {
		encoding: "utf8",
	});

test("report: writes a reports/<YYYY-Www>.md with the mandatory badge, given empty candidates", async () => {
	const project = await mkdtemp(join(tmpdir(), "ua-project-"));
	try {
		const runDir = run("collect.mjs", [project]).trim();
		const candidatesPath = join(runDir, "candidates.jsonl");
		const reportPath = run("report.mjs", [project, candidatesPath]).trim();

		// filename is an ISO week
		assert.match(reportPath, /\.upgrade-advisor\/reports\/\d{4}-W\d{2}\.md$/);

		const body = await readFile(reportPath, "utf8");
		assert.match(
			body,
			/^# Upgrade Advisor — \d{4}-W\d{2}/m,
			"report must open with the badge header",
		);
		assert.ok(
			body.toLowerCase().includes("no new updates"),
			"empty candidates must yield a no-new-updates report",
		);
	} finally {
		await rm(project, { recursive: true, force: true });
	}
});
