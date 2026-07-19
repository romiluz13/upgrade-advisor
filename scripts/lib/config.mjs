// loadConfig(projectPath) → { autoCommit: boolean, trackSkills: boolean }.
// Reads .upgrade-advisor/config.yml. Safe defaults:
//   autoCommit: false (no unattended commits to the user's repo)
//   trackSkills: true (backward compatible — v2 tracks skills unless opted out)
// Missing or malformed file → safe defaults. Minimal line-based parser for this
// flat single-key-per-line shape; not a general YAML parser.

import { readFile } from "node:fs/promises";
import { join } from "node:path";

const DEFAULTS = { autoCommit: false, trackSkills: true };

const BOOL_KEYS = ["autoCommit", "trackSkills"];

export async function loadConfig(projectPath) {
	let raw;
	try {
		raw = await readFile(
			join(projectPath, ".upgrade-advisor", "config.yml"),
			"utf8",
		);
	} catch {
		return { ...DEFAULTS };
	}

	const config = { ...DEFAULTS };
	for (const line of raw.split(/\r?\n/)) {
		for (const key of BOOL_KEYS) {
			const m = line.match(new RegExp(`^\\s*${key}\\s*:\\s*(\\S+)\\s*$`));
			if (m) {
				config[key] = m[1].toLowerCase() === "true";
			}
		}
	}
	return config;
}
