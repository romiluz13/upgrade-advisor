// Test seam: gitSinceLastRun(projectPath, sinceIso) → list of commits since
// the given ISO timestamp. Uses a real fixture git repo. Deterministic.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execSync, execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const SKILL_DIR = fileURLToPath(new URL("..", import.meta.url));
const script = join(SKILL_DIR, "scripts", "git-since-last-run.sh");

const git = (dir, args) => {
	try {
		return execSync(`git -C "${dir}" ${args}`, { encoding: "utf8" });
	} catch (e) {
		throw new Error(`git fixture failed: ${args}: ${e.message}`);
	}
};

const fixtureRepo = async () => {
	const dir = await mkdtemp(join(tmpdir(), "ua-git-"));
	git(dir, "init -q");
	git(dir, 'config user.email "t@t"');
	git(dir, 'config user.name "t"');
	return dir;
};

const commitAt = (dir, date, msg) => {
	// commit with a backdated author/committer date
	try {
		execSync(
			`git -C "${dir}" commit -q --allow-empty --date="${date}" -m "${msg}"`,
			{
				env: {
					...process.env,
					GIT_AUTHOR_DATE: date,
					GIT_COMMITTER_DATE: date,
				},
			},
		);
	} catch (e) {
		throw new Error(`git fixture commit failed: ${msg}: ${e.message}`);
	}
};

test("gitSinceLastRun: lists commits strictly after the since timestamp", async () => {
	const dir = await fixtureRepo();
	try {
		commitAt(dir, "2026-07-01T00:00:00", "old commit");
		commitAt(dir, "2026-07-10T00:00:00", "recent commit");
		commitAt(dir, "2026-07-14T00:00:00", "latest commit");

		const out = execFileSync("bash", [script, dir, "2026-07-05T00:00:00"], {
			encoding: "utf8",
		});
		const commits = out.split("\n").filter(Boolean);
		assert.equal(commits.length, 2, "only the 2 commits after 2026-07-05");
		assert.ok(
			commits[0].includes("recent commit") ||
				commits[0].includes("latest commit"),
		);
		assert.ok(!out.includes("old commit"), "old commit excluded");
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
});

test("gitSinceLastRun: no commits since → empty output, no crash", async () => {
	const dir = await fixtureRepo();
	try {
		commitAt(dir, "2026-07-01T00:00:00", "only old commit");
		const out = execFileSync("bash", [script, dir, "2026-07-10T00:00:00"], {
			encoding: "utf8",
		});
		assert.equal(out.trim(), "");
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
});

test("gitSinceLastRun: not a git repo → empty output, no crash", async () => {
	const dir = await mkdtemp(join(tmpdir(), "ua-nogit-"));
	try {
		const out = execFileSync("bash", [script, dir, "2026-07-01T00:00:00"], {
			encoding: "utf8",
		});
		assert.equal(out.trim(), "");
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
});

test("gitSinceLastRun: empty since (first run) → full log, not silent failure", async () => {
	// regression: collect-runner used to pass null → string "null" →
	// `git log --after="null"` failed silently. Empty string must print full log.
	const dir = await fixtureRepo();
	try {
		commitAt(dir, "2026-07-01T00:00:00", "first commit");
		commitAt(dir, "2026-07-10T00:00:00", "second commit");
		const out = execFileSync("bash", [script, dir, ""], { encoding: "utf8" });
		const commits = out.split("\n").filter(Boolean);
		assert.equal(commits.length, 2, "empty since → full log (both commits)");
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
});
