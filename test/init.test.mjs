// Ticket 04: runInit(projectPath) bootstraps .upgrade-advisor/ + starter files
// + runs the first collection (seeds state). Idempotent: won't clobber existing
// overrides.yml or state.json.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, readFile, writeFile, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const SKILL_DIR = fileURLToPath(new URL("..", import.meta.url));
const script = join(SKILL_DIR, "scripts", "init.mjs");

const runInit = (project) =>
	execFileSync("node", [script, project], { encoding: "utf8" });

test("init: creates .upgrade-advisor/ + overrides.yml + config.yml + seeds state", async () => {
	const dir = await mkdtemp(join(tmpdir(), "ua-init-"));
	try {
		// a fixture manifest so runCollect has something to derive
		await writeFile(
			join(dir, "package.json"),
			JSON.stringify({ name: "demo", dependencies: { next: "^15.0" } }),
		);

		const output = runInit(dir);

		// overrides.yml exists with common noise entries
		const overrides = await readFile(
			join(dir, ".upgrade-advisor", "overrides.yml"),
			"utf8",
		);
		assert.match(overrides, /remove:/);
		assert.match(overrides, /@types\/node/);
		assert.match(overrides, /eslint/);
		assert.match(overrides, /prettier/);

		// config.yml exists with autoCommit: false
		const config = await readFile(
			join(dir, ".upgrade-advisor", "config.yml"),
			"utf8",
		);
		assert.match(config, /autoCommit:\s*false/);
		assert.match(config, /trackSkills:\s*true/);

		// state.json seeded (runCollect ran)
		const state = JSON.parse(
			await readFile(join(dir, ".upgrade-advisor", "state.json"), "utf8"),
		);
		assert.ok(state.next?.lastSeenVersion, "next was seeded");

		// output contains the cron line
		assert.match(output, /crontab|cron/i);
		assert.match(output, /upgrade-advisor/i);
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
});

test("init: idempotent — doesn't clobber an existing overrides.yml or state.json", async () => {
	const dir = await mkdtemp(join(tmpdir(), "ua-init-idem-"));
	try {
		await writeFile(
			join(dir, "package.json"),
			JSON.stringify({ name: "demo", dependencies: { next: "^15.0" } }),
		);

		// first init
		runInit(dir);

		// user edits overrides.yml
		const overridesPath = join(dir, ".upgrade-advisor", "overrides.yml");
		await writeFile(overridesPath, "remove:\n  - my-custom-noise\n");
		// user has a state.json with a specific seed
		const statePath = join(dir, ".upgrade-advisor", "state.json");
		const existingState = await readFile(statePath, "utf8");

		// second init
		runInit(dir);

		// overrides.yml preserved (not clobbered)
		const overrides = await readFile(overridesPath, "utf8");
		assert.match(overrides, /my-custom-noise/);
		assert.ok(
			!/@types\/node/.test(overrides),
			"starter noise did not overwrite user's edits",
		);

		// state.json preserved
		const state = await readFile(statePath, "utf8");
		assert.equal(state, existingState, "state.json not clobbered");
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
});
