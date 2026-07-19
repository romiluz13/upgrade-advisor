// Ticket 02: loadConfig(projectPath) → { autoCommit: boolean }.
// Missing/malformed → { autoCommit: false } (safe default — no unattended commits).
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadConfig } from "../scripts/lib/config.mjs";

test("loadConfig: autoCommit: true → { autoCommit: true }", async () => {
	const dir = await mkdtemp(join(tmpdir(), "ua-cfg-"));
	try {
		await mkdir(join(dir, ".upgrade-advisor"), { recursive: true });
		await writeFile(
			join(dir, ".upgrade-advisor", "config.yml"),
			"autoCommit: true\n",
		);
		assert.deepEqual(await loadConfig(dir), {
			autoCommit: true,
			trackSkills: true,
		});
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
});

test("loadConfig: autoCommit: false → { autoCommit: false }", async () => {
	const dir = await mkdtemp(join(tmpdir(), "ua-cfg-"));
	try {
		await mkdir(join(dir, ".upgrade-advisor"), { recursive: true });
		await writeFile(
			join(dir, ".upgrade-advisor", "config.yml"),
			"autoCommit: false\n",
		);
		assert.deepEqual(await loadConfig(dir), {
			autoCommit: false,
			trackSkills: true,
		});
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
});

test("loadConfig: missing config file → { autoCommit: false } (safe default)", async () => {
	const dir = await mkdtemp(join(tmpdir(), "ua-cfg-"));
	try {
		assert.deepEqual(await loadConfig(dir), {
			autoCommit: false,
			trackSkills: true,
		});
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
});

test("loadConfig: malformed config file → { autoCommit: false } (resilient)", async () => {
	const dir = await mkdtemp(join(tmpdir(), "ua-cfg-"));
	try {
		await mkdir(join(dir, ".upgrade-advisor"), { recursive: true });
		await writeFile(
			join(dir, ".upgrade-advisor", "config.yml"),
			"this is not: valid: yaml: at all\n",
		);
		assert.deepEqual(await loadConfig(dir), {
			autoCommit: false,
			trackSkills: true,
		});
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
});

test("loadConfig: trackSkills: false → { trackSkills: false }", async () => {
	const dir = await mkdtemp(join(tmpdir(), "ua-cfg-"));
	try {
		await mkdir(join(dir, ".upgrade-advisor"), { recursive: true });
		await writeFile(
			join(dir, ".upgrade-advisor", "config.yml"),
			"trackSkills: false\n",
		);
		assert.deepEqual(await loadConfig(dir), {
			autoCommit: false,
			trackSkills: false,
		});
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
});

test("loadConfig: missing trackSkills key → trackSkills: true (backward compatible)", async () => {
	const dir = await mkdtemp(join(tmpdir(), "ua-cfg-"));
	try {
		await mkdir(join(dir, ".upgrade-advisor"), { recursive: true });
		await writeFile(
			join(dir, ".upgrade-advisor", "config.yml"),
			"autoCommit: true\n",
		);
		assert.deepEqual(await loadConfig(dir), {
			autoCommit: true,
			trackSkills: true,
		});
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
});
