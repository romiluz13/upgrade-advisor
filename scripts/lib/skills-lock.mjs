// loadSkillsLock(lockfilePath) → { sources: [{ source, skills: [name, ...] }] }
//
// Parses a `skills-lock.json` file (the npx skills CLI manifest) and groups
// installed skills by their GitHub source repo. Graceful: missing file,
// malformed JSON, or empty skills → { sources: [] }. Never throws.
//
// The lockfile shape (skills@1.5.19):
//   {
//     "version": 1,
//     "skills": {
//       "<skill-name>": {
//         "source": "mattpocock/skills",        ← the GitHub repo we track releases for
//         "sourceType": "github",
//         "skillPath": "skills/engineering/<name>/SKILL.md",
//         "computedHash": "<sha256>"
//       },
//       ...
//     }
//   }
//
// We group by `source` because the unit of update is the source repo, not the
// individual skill (npx skills update fetches from the source repo as a whole,
// and GitHub Releases are per-repo). The `skills` array per source lets the
// judgment phase cross-reference which installed skills a release touches.

import { readFileSync } from "node:fs";

export function loadSkillsLock(lockfilePath) {
	let raw;
	try {
		raw = readFileSync(lockfilePath, "utf8");
	} catch {
		return { sources: [] };
	}

	let parsed;
	try {
		parsed = JSON.parse(raw);
	} catch {
		return { sources: [] };
	}

	const skills = parsed?.skills;
	if (!skills || typeof skills !== "object") {
		return { sources: [] };
	}

	// group skill names by source repo
	const bySource = new Map();
	for (const [name, entry] of Object.entries(skills)) {
		const source = entry?.source;
		if (!source || typeof source !== "string") continue;
		if (!bySource.has(source)) bySource.set(source, []);
		// dedupe (a skill name shouldn't repeat, but be safe)
		const list = bySource.get(source);
		if (!list.includes(name)) list.push(name);
	}

	return {
		sources: [...bySource.entries()].map(([source, skills]) => ({
			source,
			skills,
		})),
	};
}
