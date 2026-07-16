// Ticket 01: bump-last-run.mjs must work with a project path containing spaces.
// Regression: the old SKILL.md contract used `node -e "...bumpLastRun('$PROJECT'..."`
// which broke when $PROJECT had a space (single-quote wrapping). The thin CLI
// wrapper takes the path as argv[2], so spaces are safe.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const SKILL_DIR = fileURLToPath(new URL("..", import.meta.url));
const script = join(SKILL_DIR, "scripts", "bump-last-run.mjs");

test("bump-last-run.mjs: updates state.lastRun, works with a path containing spaces", async () => {
	// a project path with a space in it — the exact case the old node -e one-liner broke on
	const project = await mkdtemp(join(tmpdir(), "ua with spaces-"));
	try {
		execFileSync("node", [script, project], { encoding: "utf8" });
		const state = JSON.parse(
			await readFile(join(project, ".upgrade-advisor", "state.json"), "utf8"),
		);
		assert.ok(state.lastRun, "lastRun must be set");
		assert.match(
			state.lastRun,
			/^\d{4}-\d{2}-\d{2}T/,
			"lastRun is an ISO timestamp",
		);
	} finally {
		await rm(project, { recursive: true, force: true });
	}
});

test("bump-last-run.mjs: preserves existing tech entries in state.json", async () => {
	const project = await mkdtemp(join(tmpdir(), "ua-bump-"));
	try {
		const { mkdir, writeFile } = await import("node:fs/promises");
		await mkdir(join(project, ".upgrade-advisor"), { recursive: true });
		await writeFile(
			join(project, ".upgrade-advisor", "state.json"),
			JSON.stringify({ mongodb: { lastSeenVersion: "7.5.0" } }),
		);
		execFileSync("node", [script, project], { encoding: "utf8" });
		const state = JSON.parse(
			await readFile(join(project, ".upgrade-advisor", "state.json"), "utf8"),
		);
		assert.equal(
			state.mongodb.lastSeenVersion,
			"7.5.0",
			"tech entry preserved",
		);
		assert.ok(state.lastRun, "lastRun set");
	} finally {
		await rm(project, { recursive: true, force: true });
	}
});
