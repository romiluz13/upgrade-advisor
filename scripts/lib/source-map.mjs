// Curated source map loader + lookup.
// sources.yaml maps known technology names to changelog source descriptors.
// Minimal line-based YAML parser for this controlled flat 2-level shape
// (tech → {type, repo/url}); not a general YAML parser.
//
// Unknown techs return null — the fallback chain (GitHub Releases → npm → PyPI)
// is handled by collect-changelog.mjs, not here.

import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { join, dirname } from "node:path";

const SKILL_DIR = dirname(fileURLToPath(import.meta.url));
const SOURCES_PATH = join(SKILL_DIR, "..", "..", "sources.yaml");

let cache = null;
let parsePromise = null;

async function ensureLoaded() {
	if (!parsePromise) {
		parsePromise = (async () => {
			let raw;
			try {
				raw = await readFile(SOURCES_PATH, "utf8");
			} catch {
				cache = {};
				return;
			}
			cache = parseSourcesYaml(raw);
		})();
	}
	return parsePromise;
}

// Parse the controlled sources.yaml shape: top-level `tech:` sections, each with
// indented `key: value` descriptor fields. Returns { tech: { ...descriptor } }.
function parseSourcesYaml(raw) {
	const map = {};
	let section = null;
	for (const line of raw.split(/\r?\n/)) {
		if (!line.trim() || line.trim().startsWith("#")) continue;
		if (/^\S/.test(line)) {
			const m = line.match(/^([^:\s]+):\s*$/);
			section = m ? m[1] : null;
			if (section) map[section] = {};
		} else if (section) {
			const m = line.match(/^\s+([^:\s]+):\s*(.*)$/);
			if (m) map[section][m[1]] = stripValue(m[2]);
		}
	}
	return map;
}

function stripValue(v) {
	const trimmed = v.trim();
	if (/^['"].*['"]$/.test(trimmed)) return trimmed.slice(1, -1);
	return trimmed;
}

export async function lookupSource(tech) {
	await ensureLoaded();
	return cache[tech] ?? null;
}

export async function loadSourceMap() {
	await ensureLoaded();
	return cache;
}
