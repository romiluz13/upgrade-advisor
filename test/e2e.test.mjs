// Ticket 01 acceptance gate: a headless end-to-end invocation (Phase 1 → Phase 2)
// against a fixture project produces the empty report with no error.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, readFile, writeFile, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { runCollect } from "../scripts/lib/collect-runner.mjs";

const SKILL_DIR = fileURLToPath(new URL("..", import.meta.url));
const script = (name) => join(SKILL_DIR, "scripts", name);

test("e2e: collect → report produces an empty weekly report with no error", async () => {
	const project = await mkdtemp(join(tmpdir(), "ua-e2e-"));
	try {
		const runDir = execFileSync("node", [script("collect.mjs"), project], {
			encoding: "utf8",
		}).trim();
		// Phase 2: agent judges candidates → judged-entries.json. Empty run → [] → "no new updates".
		const judgedPath = join(runDir, "judged-entries.json");
		await writeFile(judgedPath, "[]");
		const reportPath = execFileSync(
			"node",
			[script("report.mjs"), project, judgedPath, join(runDir, "errors.json")],
			{ encoding: "utf8" },
		).trim();

		assert.match(reportPath, /\.upgrade-advisor\/reports\/\d{4}-W\d{2}\.md$/);
		const body = await readFile(reportPath, "utf8");
		assert.match(body, /^# Upgrade Advisor — \d{4}-W\d{2}/m);
		assert.ok(body.toLowerCase().includes("no new updates"));
	} finally {
		await rm(project, { recursive: true, force: true });
	}
});

test("collect: writes stack.json + candidates + state, with injected fake fetchers (no network)", async () => {
	const project = await mkdtemp(join(tmpdir(), "ua-collect-stack-"));
	try {
		await writeFile(
			join(project, "package.json"),
			JSON.stringify({
				name: "demo",
				dependencies: { mongodb: "^6.0", next: "^15.0" },
			}),
		);
		const fakeFetchers = {
			"npm-registry": {
				async fetch(_tech, _desc, _since) {
					return {
						entries: [
							{ version: "1.0.0", date: "2026-07-01", notes: "fake", url: "u" },
						],
						latestVersion: "1.0.0",
					};
				},
			},
		};
		const resolve = async (tech) => [{ type: "npm-registry", name: tech }];
		// pre-seed state so this is a delta run (not a first-run seed)
		await mkdir(join(project, ".upgrade-advisor"), { recursive: true });
		await writeFile(
			join(project, ".upgrade-advisor", "config.yml"),
			"trackSkills: false\n", // isolate manifest derivation (no global lockfile)
		);
		await writeFile(
			join(project, ".upgrade-advisor", "state.json"),
			JSON.stringify({
				lastRun: "2026-07-01T00:00:00.000Z",
				mongodb: { lastSeenVersion: "0.9.0" },
				next: { lastSeenVersion: "0.9.0" },
			}),
		);
		// add a source file that references mongodb so the usage profile is non-empty
		await mkdir(join(project, "src"), { recursive: true });
		await writeFile(
			join(project, "src/db.js"),
			'import { MongoClient } from "mongodb";',
		);
		const { runDir, candidates, errors } = await runCollect(project, {
			resolve,
			fetchers: fakeFetchers,
		});

		const stack = JSON.parse(
			await readFile(join(runDir, "stack.json"), "utf8"),
		);
		assert.deepEqual(stack, ["mongodb", "next"]);
		assert.equal(candidates.length, 2, "one candidate per tech");
		assert.deepEqual(Object.keys(errors), []);

		// ticket 04: usage profiles + git window written to the run dir
		const profiles = JSON.parse(
			await readFile(join(runDir, "usage-profiles.json"), "utf8"),
		);
		assert.ok(profiles.mongodb, "mongodb usage profile present");
		assert.ok(
			profiles.mongodb.fileCount >= 1,
			"mongodb is referenced in src/db.js",
		);
		const gitWindow = await readFile(join(runDir, "git-window.txt"), "utf8");
		assert.equal(
			gitWindow.trim(),
			"",
			"fixture has no git repo → empty window",
		);

		// state bumped with lastSeenVersion per tech
		const state = JSON.parse(
			await readFile(join(project, ".upgrade-advisor", "state.json"), "utf8"),
		);
		assert.equal(state.mongodb.lastSeenVersion, "1.0.0");
		assert.equal(state.next.lastSeenVersion, "1.0.0");
	} finally {
		await rm(project, { recursive: true, force: true });
	}
});
