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
