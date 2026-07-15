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
import { join } from "node:path";
import { resolveStack } from "./resolve-stack.mjs";
import { loadState, saveState } from "./state.mjs";
import { collectChangelog } from "./collect-changelog.mjs";
import { makeResolver } from "./resolver.mjs";
import { lookupSource } from "./source-map.mjs";
import { fetchGithubReleases } from "./fetchers/github-releases.mjs";
import { fetchNpmRegistry } from "./fetchers/npm-registry.mjs";
import { fetchPypiRegistry } from "./fetchers/pypi-registry.mjs";

export const defaultFetchers = {
	"github-releases": { fetch: fetchGithubReleases },
	"npm-registry": { fetch: fetchNpmRegistry },
	"pypi-registry": { fetch: fetchPypiRegistry },
};

export const defaultResolve = makeResolver(lookupSource);

export async function runCollect(projectPath, { resolve, fetchers }) {
	const stamp = new Date().toISOString().replace(/[:.]/g, "-");
	const runDir = join(projectPath, ".upgrade-advisor", `run-${stamp}`);
	await mkdir(runDir, { recursive: true });

	const stack = await resolveStack(projectPath);
	await writeFile(join(runDir, "stack.json"), JSON.stringify(stack, null, 2));

	const state = await loadState(projectPath);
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

	// bump lastSeenVersion per tech (global lastRun stays for Phase 2 / ticket 06)
	for (const [tech, version] of Object.entries(stateUpdates)) {
		state[tech] = { ...(state[tech] || {}), lastSeenVersion: version };
	}
	await saveState(projectPath, state);

	return { runDir, stack, candidates, errors, state };
}
