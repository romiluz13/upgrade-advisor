import { test } from "node:test";
import assert from "node:assert/strict";
import { writeFileSync, mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { dirname } from "node:path";
import { loadSkillsLock } from "../scripts/lib/skills-lock.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const tmp = join(__dirname, "tmp-skills-lock-fixtures");

function fixture(content) {
	mkdirSync(tmp, { recursive: true });
	const p = join(tmp, `lock-${Math.random().toString(36).slice(2)}.json`);
	writeFileSync(p, content);
	return p;
}

function cleanup() {
	try {
		rmSync(tmp, { recursive: true, force: true });
	} catch {}
}

test("loadSkillsLock: returns { sources: [] } for a missing file", () => {
	cleanup();
	const r = loadSkillsLock(join(tmp, "nonexistent.json"));
	assert.deepEqual(r, { sources: [] });
});

test("loadSkillsLock: returns { sources: [] } for malformed JSON", () => {
	cleanup();
	const p = fixture("{ not valid json");
	const r = loadSkillsLock(p);
	assert.deepEqual(r, { sources: [] });
});

test("loadSkillsLock: returns { sources: [] } for empty skills object", () => {
	cleanup();
	const p = fixture(JSON.stringify({ version: 1, skills: {} }));
	const r = loadSkillsLock(p);
	assert.deepEqual(r, { sources: [] });
});

test("loadSkillsLock: groups skills by source — single source", () => {
	cleanup();
	const p = fixture(
		JSON.stringify({
			version: 1,
			skills: {
				"ask-matt": {
					source: "mattpocock/skills",
					sourceType: "github",
					skillPath: "skills/ask-matt/SKILL.md",
					computedHash: "abc",
				},
				tdd: {
					source: "mattpocock/skills",
					sourceType: "github",
					skillPath: "skills/tdd/SKILL.md",
					computedHash: "def",
				},
			},
		}),
	);
	const r = loadSkillsLock(p);
	assert.equal(r.sources.length, 1);
	assert.equal(r.sources[0].source, "mattpocock/skills");
	assert.deepEqual(r.sources[0].skills.sort(), ["ask-matt", "tdd"]);
	cleanup();
});

test("loadSkillsLock: groups skills by source — multi-source", () => {
	cleanup();
	const p = fixture(
		JSON.stringify({
			version: 1,
			skills: {
				"ask-matt": {
					source: "mattpocock/skills",
					sourceType: "github",
					skillPath: "skills/ask-matt/SKILL.md",
					computedHash: "abc",
				},
				"agent-browser": {
					source: "vercel-labs/agent-browser",
					sourceType: "github",
					skillPath: "skills/agent-browser/SKILL.md",
					computedHash: "xyz",
				},
			},
		}),
	);
	const r = loadSkillsLock(p);
	assert.equal(r.sources.length, 2);
	const sources = r.sources.map((s) => s.source).sort();
	assert.deepEqual(sources, ["mattpocock/skills", "vercel-labs/agent-browser"]);
	cleanup();
});

test("loadSkillsLock: handles a skill with no source field (skipped)", () => {
	cleanup();
	const p = fixture(
		JSON.stringify({
			version: 1,
			skills: {
				orphan: {
					sourceType: "github",
					skillPath: "skills/orphan/SKILL.md",
					computedHash: "a",
				},
				tdd: {
					source: "mattpocock/skills",
					skillPath: "skills/tdd/SKILL.md",
					computedHash: "b",
				},
			},
		}),
	);
	const r = loadSkillsLock(p);
	assert.equal(r.sources.length, 1);
	assert.equal(r.sources[0].source, "mattpocock/skills");
	assert.deepEqual(r.sources[0].skills, ["tdd"]);
	cleanup();
});
