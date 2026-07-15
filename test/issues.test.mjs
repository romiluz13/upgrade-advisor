// Test seam: openIssues(projectPath, highEntries, { ghRunner }) →
//   { opened: [{tech, version, url}], skipped: null | "reason" }
// Injectable ghRunner so tests don't open real issues. Skip logic tested
// for non-GitHub + unauthed gh.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execSync } from "node:child_process";
import { openIssues } from "../scripts/lib/issues.mjs";

const highEntries = [
  {
    tech: "mongodb",
    version: "7.5.0",
    date: "2026-07-10",
    notes: "Improves connection pooling",
    url: "https://www.npmjs.com/package/mongodb/v/7.5.0",
    tier: "high",
    why: "src/db.js uses MongoClient with default pool settings",
    upgradePlan: {
      from: "7.4.0",
      to: "7.5.0",
      manifestLine: "package.json: dependencies.mongodb",
      breaking: "maxPoolSize default changed from 100 to 50",
    },
  },
];

test("openIssues: opens one GitHub issue per high entry via the gh runner", async () => {
  const dir = await mkdtemp(join(tmpdir(), "ua-issues-"));
  // make it look like a GitHub repo for the remote check
  try {
    execSync(`git -C "${dir}" init -q`);
    execSync(`git -C "${dir}" remote add origin https://github.com/owner/repo.git`);
    const calls = [];
    const fakeGh = (args) => {
      calls.push(args);
      return "https://github.com/owner/repo/issues/42";
    };
    const result = await openIssues(dir, highEntries, { ghRunner: fakeGh });
    assert.equal(result.opened.length, 1);
    assert.equal(result.opened[0].tech, "mongodb");
    assert.equal(result.opened[0].url, "https://github.com/owner/repo/issues/42");
    assert.equal(result.skipped, null);
    assert.equal(calls.length, 1, "one gh issue create call");
    assert.ok(calls[0].includes("issue") && calls[0].includes("create"), "calls gh issue create");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("openIssues: skips when the repo has no GitHub remote", async () => {
  const dir = await mkdtemp(join(tmpdir(), "ua-issues-nogh-"));
  try {
    execSync(`git -C "${dir}" init -q`);
    // no remote, or a non-github remote
    execSync(`git -C "${dir}" remote add origin https://gitlab.com/owner/repo.git`);
    const result = await openIssues(dir, highEntries, {
      ghRunner: () => { throw new Error("should not be called"); },
    });
    assert.equal(result.opened.length, 0);
    assert.match(result.skipped, /no github remote/i);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("openIssues: skips when not a git repo at all", async () => {
  const dir = await mkdtemp(join(tmpdir(), "ua-issues-nogit-"));
  try {
    const result = await openIssues(dir, highEntries, {
      ghRunner: () => { throw new Error("should not be called"); },
    });
    assert.equal(result.opened.length, 0);
    assert.match(result.skipped, /no github remote/i);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("openIssues: skips when gh is not authed (runner throws auth error)", async () => {
  const dir = await mkdtemp(join(tmpdir(), "ua-issues-noauth-"));
  try {
    execSync(`git -C "${dir}" init -q`);
    execSync(`git -C "${dir}" remote add origin https://github.com/owner/repo.git`);
    const result = await openIssues(dir, highEntries, {
      ghRunner: () => { throw new Error("could not find token"); },
    });
    assert.equal(result.opened.length, 0);
    assert.match(result.skipped, /gh not authed/i);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("openIssues: empty high entries → nothing opened, not skipped", async () => {
  const dir = await mkdtemp(join(tmpdir(), "ua-issues-empty-"));
  try {
    execSync(`git -C "${dir}" init -q`);
    execSync(`git -C "${dir}" remote add origin https://github.com/owner/repo.git`);
    const result = await openIssues(dir, [], {
      ghRunner: () => { throw new Error("should not be called"); },
    });
    assert.equal(result.opened.length, 0);
    assert.equal(result.skipped, null);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
