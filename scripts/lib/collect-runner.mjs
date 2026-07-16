// runCollect(projectPath, { resolve, fetchers }) →
//   { runDir, stack, candidates, errors, state }
//
// Phase 1 orchestration:
//   1. resolveStack(projectPath) → stack
//   2. loadState(projectPath) → state
//   3. collectChangelog(stack, state, { resolve, fetchers }) →
//        { candidates, stateUpdates, errors }
//   4. write runDir/stack.json, runDir/candidates.jsonl, runDir/errors.json
//   5. bump state[tech].lastSeenVersion per stateUpdates; saveState
//   (global lastRun is bumped in Phase 2 / ticket 06, not here.)
//
// Injectable resolve + fetchers so tests run without network. The CLI
// (collect.mjs) passes the real defaults.

import { mkdir, writeFile } from "node:fs/promises";
import { join, dirname } from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { resolveStack } from "./resolve-stack.mjs";
import { loadState, saveState } from "./state.mjs";
import { collectChangelog } from "./collect-changelog.mjs";
import { makeResolver } from "./resolver.mjs";
import { lookupSource } from "./source-map.mjs";
import { fetchGithubReleases } from "./fetchers/github-releases.mjs";
import { fetchNpmRegistry } from "./fetchers/npm-registry.mjs";
import { fetchPypiRegistry } from "./fetchers/pypi-registry.mjs";
import { usageProfile } from "./usage-profile.mjs";

const SKILL_DIR = dirname(fileURLToPath(import.meta.url));
const GIT_SCRIPT = join(SKILL_DIR, "..", "git-since-last-run.sh");

export const defaultFetchers = {
	"github-releases": { fetch: fetchGithubReleases },
	"npm-registry": { fetch: fetchNpmRegistry },
	"pypi-registry": { fetch: fetchPypiRegistry },
};

export const defaultResolve = makeResolver(lookupSource, { fetchNpmMetadata });

// Fetch npm registry metadata for a package → { repository: { url } | string | undefined }.
// Used by the resolver to find a GitHub repo for rich release notes. Returns null
// on any failure (resilient — falls back to the npm/pypi registry net).
async function fetchNpmMetadata(name) {
	const res = await fetch(
		`https://registry.npmjs.org/${encodeURIComponent(name)}`,
	);
	if (!res.ok) return null;
	const data = await res.json();
	return { repository: data.repository };
}

export async function runCollect(projectPath, { resolve, fetchers }) {
	const stamp = new Date().toISOString().replace(/[:.]/g, "-");
	const runDir = join(projectPath, ".upgrade-advisor", `run-${stamp}`);
	await mkdir(runDir, { recursive: true });

	const stack = await resolveStack(projectPath);
	await writeFile(join(runDir, "stack.json"), JSON.stringify(stack, null, 2));

	const state = await loadState(projectPath);
	// detect a seed run: no prior lastSeenVersion for any stack tech.
	const isSeedRun =
		stack.length > 0 && stack.every((t) => !state[t]?.lastSeenVersion);
	const { candidates, stateUpdates, errors } = await collectChangelog(
		stack,
		state,
		{
			resolve,
			fetchers,
		},
	);

	await writeFile(
		join(runDir, "candidates.jsonl"),
		candidates.map((c) => JSON.stringify(c)).join("\n") +
			(candidates.length ? "\n" : ""),
	);
	await writeFile(join(runDir, "errors.json"), JSON.stringify(errors, null, 2));
	await writeFile(join(runDir, "seed-run.json"), JSON.stringify({ isSeedRun }));

	// Phase 2 inputs (ticket 04): per-tech usage profiles + git window since
	// lastRun. Both are deterministic, no LLM. Empty/missing → empty output
	// (resilient — Phase 2 treats empty as zero signal).
	const profiles = {};
	for (const tech of stack) {
		profiles[tech] = await usageProfile(projectPath, tech);
	}
	await writeFile(
		join(runDir, "usage-profiles.json"),
		JSON.stringify(profiles, null, 2),
	);

	const lastRun = state.lastRun ?? "";
	let gitWindow = "";
	try {
		gitWindow = execFileSync("bash", [GIT_SCRIPT, projectPath, lastRun], {
			encoding: "utf8",
		});
	} catch {
		gitWindow = ""; // not a git repo or git missing → empty window
	}
	await writeFile(join(runDir, "git-window.txt"), gitWindow);

	// bump lastSeenVersion per tech (global lastRun stays for Phase 2 / ticket 06)
	for (const [tech, version] of Object.entries(stateUpdates)) {
		state[tech] = { ...(state[tech] || {}), lastSeenVersion: version };
	}
	await saveState(projectPath, state);

	return { runDir, stack, candidates, errors, state };
}
