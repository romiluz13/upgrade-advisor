// Ticket 02: skill source repos flow through collect-runner end-to-end.
// Fixture lockfile + injected fake fetchers — no real network.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runCollect } from "../scripts/lib/collect-runner.mjs";

// a fake lockfile we write into the project's .upgrade-advisor/ so the test
// doesn't depend on the user's real ~/skills-lock.json
const FAKE_LOCK = JSON.stringify({
	version: 1,
	skills: {
		tdd: {
			source: "mattpocock/skills",
			sourceType: "github",
			skillPath: "skills/tdd/SKILL.md",
			computedHash: "a",
		},
		"grill-with-docs": {
			source: "mattpocock/skills",
			sourceType: "github",
			skillPath: "skills/grill-with-docs/SKILL.md",
			computedHash: "b",
		},
		"agent-browser": {
			source: "vercel-labs/agent-browser",
			sourceType: "github",
			skillPath: "skills/agent-browser/SKILL.md",
			computedHash: "c",
		},
	},
});

// fake fetcher: returns one release for mattpocock/skills, none for others
function makeFakeFetchers() {
	return {
		"github-releases": {
			fetch: async (_tech, descriptor, since) => {
				if (descriptor.repo === "mattpocock/skills") {
					return {
						latestVersion: "v1.1.0",
						entries:
							since === "v1.0.0"
								? [
										{
											tech: "mattpocock/skills",
											version: "v1.1.0",
											date: "2026-07-08",
											notes:
												"grill-with-docs: changed interview flow. tdd: minor fix.",
											url: "https://github.com/mattpocock/skills/releases/tag/v1.1.0",
										},
									]
								: [],
					};
				}
				return { latestVersion: null, entries: [] };
			},
		},
		"npm-registry": {
			fetch: async () => ({ latestVersion: null, entries: [] }),
		},
		"pypi-registry": {
			fetch: async () => ({ latestVersion: null, entries: [] }),
		},
	};
}

// fake resolver: source repos resolve directly to github-releases (no curated, no npm net)
function makeFakeResolve() {
	return async (tech) => {
		if (tech === "mattpocock/skills" || tech === "vercel-labs/agent-browser") {
			return [{ type: "github-releases", repo: tech }];
		}
		return [
			{ type: "npm-registry", name: tech },
			{ type: "pypi-registry", name: tech },
		];
	};
}

test("collect-runner: skill source repos appear in stack when trackSkills: true", async () => {
	const dir = await mkdtemp(join(tmpdir(), "ua-skills-"));
	try {
		await mkdir(join(dir, ".upgrade-advisor"), { recursive: true });
		// no package.json → empty manifest stack; skills come from the lockfile
		await writeFile(
			join(dir, ".upgrade-advisor", "skills-lock.json"),
			FAKE_LOCK,
		);
		await writeFile(
			join(dir, ".upgrade-advisor", "config.yml"),
			"trackSkills: true\n",
		);
		// pre-seed mattpocock/skills at v1.0.0 so the fake fetcher returns v1.1.0
		await writeFile(
			join(dir, ".upgrade-advisor", "state.json"),
			JSON.stringify({ "mattpocock/skills": { lastSeenVersion: "v1.0.0" } }),
		);

		const { runDir, stack, candidates } = await runCollect(dir, {
			resolve: makeFakeResolve(),
			fetchers: makeFakeFetchers(),
		});

		// source repos appear in stack
		assert.ok(
			stack.includes("mattpocock/skills"),
			"mattpocock/skills in stack",
		);
		assert.ok(
			stack.includes("vercel-labs/agent-browser"),
			"vercel-labs/agent-browser in stack",
		);

		// skills-installed.json lists which skills each source provides
		const installed = JSON.parse(
			await readFile(join(runDir, "skills-installed.json"), "utf8"),
		);
		assert.deepEqual(installed["mattpocock/skills"].sort(), [
			"grill-with-docs",
			"tdd",
		]);
		assert.deepEqual(installed["vercel-labs/agent-browser"], ["agent-browser"]);

		// candidate surfaced from the fake fetcher
		assert.equal(candidates.length, 1);
		assert.equal(candidates[0].tech, "mattpocock/skills");
		assert.equal(candidates[0].version, "v1.1.0");
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
});

test("collect-runner: trackSkills: false → no skill source repos in stack", async () => {
	const dir = await mkdtemp(join(tmpdir(), "ua-skills-"));
	try {
		await mkdir(join(dir, ".upgrade-advisor"), { recursive: true });
		await writeFile(
			join(dir, ".upgrade-advisor", "skills-lock.json"),
			FAKE_LOCK,
		);
		await writeFile(
			join(dir, ".upgrade-advisor", "config.yml"),
			"trackSkills: false\n",
		);

		const { stack } = await runCollect(dir, {
			resolve: makeFakeResolve(),
			fetchers: makeFakeFetchers(),
		});

		assert.ok(
			!stack.includes("mattpocock/skills"),
			"mattpocock/skills NOT in stack",
		);
		assert.ok(
			!stack.includes("vercel-labs/agent-browser"),
			"vercel-labs/agent-browser NOT in stack",
		);
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
});

test("collect-runner: missing lockfile → no skill source repos (graceful)", async () => {
	const dir = await mkdtemp(join(tmpdir(), "ua-skills-"));
	const fakeHome = await mkdtemp(join(tmpdir(), "ua-skills-home-"));
	const origHome = process.env.HOME;
	process.env.HOME = fakeHome; // global fallback finds no lockfile here
	try {
		await mkdir(join(dir, ".upgrade-advisor"), { recursive: true });
		await writeFile(
			join(dir, ".upgrade-advisor", "config.yml"),
			"trackSkills: true\n",
		);
		// no skills-lock.json anywhere — should be graceful, no skills in stack, no error

		const { stack, errors } = await runCollect(dir, {
			resolve: makeFakeResolve(),
			fetchers: makeFakeFetchers(),
		});

		assert.ok(
			!stack.includes("mattpocock/skills"),
			"no skill repos when lockfile missing",
		);
		assert.deepEqual(errors, {});
	} finally {
		process.env.HOME = origHome;
		await rm(dir, { recursive: true, force: true });
		await rm(fakeHome, { recursive: true, force: true });
	}
});

// inline readFile import (kept the test file self-contained)
import { readFile } from "node:fs/promises";
