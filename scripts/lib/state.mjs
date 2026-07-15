// state.json persistence: { lastRun, tech: { lastSeenVersion, lastRun } }.
// Committed per-project under .upgrade-advisor/state.json.

import { readFile, writeFile, mkdir } from "node:fs/promises";
import { join } from "node:path";

const statePath = (projectPath) =>
	join(projectPath, ".upgrade-advisor", "state.json");

export async function loadState(projectPath) {
	try {
		const raw = await readFile(statePath(projectPath), "utf8");
		return JSON.parse(raw);
	} catch {
		return {};
	}
}

export async function saveState(projectPath, state) {
	await mkdir(join(projectPath, ".upgrade-advisor"), { recursive: true });
	await writeFile(statePath(projectPath), JSON.stringify(state, null, 2));
}

// bumpLastRun(projectPath, timestamp) → sets state.lastRun, preserves tech entries.
// Called only after a successful Phase 2 commit (idempotency: lastRun marks the
// boundary for the next run's git-diff window).
export async function bumpLastRun(projectPath, timestamp) {
	const state = await loadState(projectPath);
	state.lastRun = timestamp;
	await saveState(projectPath, state);
}
