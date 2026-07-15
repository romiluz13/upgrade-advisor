// Ticket 01 acceptance gate: a headless end-to-end invocation (Phase 1 → Phase 2)
// against a fixture project produces the empty report with no error.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const SKILL_DIR = fileURLToPath(new URL("..", import.meta.url));
const script = (name) => join(SKILL_DIR, "scripts", name);

test("e2e: collect → report produces an empty weekly report with no error", async () => {
	const project = await mkdtemp(join(tmpdir(), "ua-e2e-"));
	try {
		const runDir = execFileSync("node", [script("collect.mjs"), project], {
			encoding: "utf8",
		}).trim();
		const candidatesPath = join(runDir, "candidates.jsonl");
		const reportPath = execFileSync(
			"node",
			[script("report.mjs"), project, candidatesPath],
			{
				encoding: "utf8",
			},
		).trim();

		assert.match(reportPath, /\.upgrade-advisor\/reports\/\d{4}-W\d{2}\.md$/);
		const body = await readFile(reportPath, "utf8");
		assert.match(body, /^# Upgrade Advisor — \d{4}-W\d{2}/m);
		assert.ok(body.toLowerCase().includes("no new updates"));
	} finally {
		await rm(project, { recursive: true, force: true });
	}
});

test("collect: writes stack.json with the resolved tech stack into the run dir", async () => {
	const project = await mkdtemp(join(tmpdir(), "ua-collect-stack-"));
	try {
		await writeFile(
			join(project, "package.json"),
			JSON.stringify({ name: "demo", dependencies: { mongodb: "^6.0", next: "^15.0" } }),
		);
		const runDir = execFileSync("node", [script("collect.mjs"), project], {
			encoding: "utf8",
		}).trim();
		const stack = JSON.parse(await readFile(join(runDir, "stack.json"), "utf8"));
		assert.deepEqual(stack, ["mongodb", "next"]);
	} finally {
		await rm(project, { recursive: true, force: true });
	}
});
