// Test seam (pre-agreed in spec Testing Decisions): the scripted CLI interface —
// collect.mjs given a project path writes the candidates scratch file.
// Stub behavior (ticket 01): empty candidates list, no stack derivation yet.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const SKILL_DIR = fileURLToPath(new URL("..", import.meta.url));

const runCollect = (projectPath) =>
	execFileSync(
		"node",
		[join(SKILL_DIR, "scripts", "collect.mjs"), projectPath],
		{
			encoding: "utf8",
		},
	);

test("collect: creates a run directory with an empty candidates.jsonl in the project", async () => {
	const project = await mkdtemp(join(tmpdir(), "ua-project-"));
	try {
		const runDir = runCollect(project).trim();
		assert.ok(
			runDir.startsWith(join(project, ".upgrade-advisor")),
			`collect should print a run dir under the project; got ${runDir}`,
		);

		const candidates = await readFile(join(runDir, "candidates.jsonl"), "utf8");
		assert.equal(candidates.trim(), "", "stub candidates.jsonl must be empty");
	} finally {
		await rm(project, { recursive: true, force: true });
	}
});
