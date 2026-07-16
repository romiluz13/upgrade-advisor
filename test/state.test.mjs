// Test seam: state.mjs — load/save round-trip of state.json, missing-file → {}.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadState, saveState } from "../scripts/lib/state.mjs";

test("loadState: missing state.json → empty object", async () => {
	const dir = await mkdtemp(join(tmpdir(), "ua-state-"));
	try {
		assert.deepEqual(await loadState(dir), {});
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
});

test("saveState + loadState: round-trips the state object", async () => {
	const dir = await mkdtemp(join(tmpdir(), "ua-state-"));
	try {
		const state = {
			lastRun: "2026-07-14T00:00:00.000Z",
			mongodb: { lastSeenVersion: "8.2", lastRun: "2026-07-14T00:00:00.000Z" },
		};
		await saveState(dir, state);
		const loaded = await loadState(dir);
		assert.deepEqual(loaded, state);
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
});

test("saveState: writes to .upgrade-advisor/state.json", async () => {
	const dir = await mkdtemp(join(tmpdir(), "ua-state-"));
	try {
		await saveState(dir, { lastRun: "x" });
		const raw = await readFile(
			join(dir, ".upgrade-advisor", "state.json"),
			"utf8",
		);
		assert.deepEqual(JSON.parse(raw), { lastRun: "x" });
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
});
