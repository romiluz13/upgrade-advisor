// Test seam: github-releases fetcher — parse GitHub API response into entries,
// filter by sinceVersion. Mocks global.fetch (no network).
import { test } from "node:test";
import assert from "node:assert/strict";
import { fetchGithubReleases } from "../scripts/lib/fetchers/github-releases.mjs";

const desc = (repo) => ({ type: "github-releases", repo });

const mockFetch = (data) => {
	global.fetch = async () => ({
		ok: true,
		status: 200,
		json: async () => data,
	});
};

test("github-releases: maps API releases to entries with version/date/notes/url", async () => {
	mockFetch([
		{
			tag_name: "v8.2",
			published_at: "2026-07-01T00:00:00Z",
			body: "Fixes X",
			html_url: "https://github.com/o/r/releases/tag/v8.2",
		},
		{
			tag_name: "v8.1",
			published_at: "2026-06-01T00:00:00Z",
			body: "Adds Y",
			html_url: "https://github.com/o/r/releases/tag/v8.1",
		},
	]);
	const { entries, latestVersion } = await fetchGithubReleases(
		"r",
		desc("o/r"),
		null,
	);
	assert.equal(entries.length, 2);
	assert.equal(entries[0].version, "v8.2");
	assert.equal(entries[0].date, "2026-07-01");
	assert.equal(entries[0].notes, "Fixes X");
	assert.equal(entries[0].url, "https://github.com/o/r/releases/tag/v8.2");
	assert.equal(latestVersion, "v8.2");
});

test("github-releases: a 404 throws (orchestrator marks 'source fetch failed')", async () => {
	global.fetch = async () => ({
		ok: false,
		status: 404,
		json: async () => ({ message: "Not Found" }),
	});
	await assert.rejects(fetchGithubReleases("r", desc("wrong/repo"), null));
});

test("github-releases: empty releases list → empty entries, null latestVersion", async () => {
	mockFetch([]);
	const { entries, latestVersion } = await fetchGithubReleases(
		"r",
		desc("o/r"),
		null,
	);
	assert.deepEqual(entries, []);
	assert.equal(latestVersion, null);
});

test("github-releases: since filter — stops at the last-seen tag (exclusive)", async () => {
	mockFetch([
		{
			tag_name: "v8.2",
			published_at: "2026-07-01T00:00:00Z",
			body: "b",
			html_url: "u2",
		},
		{
			tag_name: "v8.1",
			published_at: "2026-06-01T00:00:00Z",
			body: "a",
			html_url: "u1",
		},
		{
			tag_name: "v8.0",
			published_at: "2026-05-01T00:00:00Z",
			body: "z",
			html_url: "u0",
		},
	]);
	const { entries, latestVersion } = await fetchGithubReleases(
		"r",
		desc("o/r"),
		"v8.1",
	);
	assert.equal(entries.length, 1, "only v8.2 is newer than v8.1");
	assert.equal(entries[0].version, "v8.2");
	assert.equal(latestVersion, "v8.2");
});

test("github-releases: filters out prereleases (canary/dev/rc) from candidates", async () => {
	mockFetch([
		{
			tag_name: "v8.2-canary.5",
			published_at: "2026-07-02T00:00:00Z",
			body: "c",
			html_url: "uc",
			prerelease: true,
		},
		{
			tag_name: "v8.2",
			published_at: "2026-07-01T00:00:00Z",
			body: "b",
			html_url: "u2",
		},
		{
			tag_name: "v8.1",
			published_at: "2026-06-01T00:00:00Z",
			body: "a",
			html_url: "u1",
		},
	]);
	const { entries, latestVersion } = await fetchGithubReleases(
		"r",
		desc("o/r"),
		null,
	);
	const versions = entries.map((e) => e.version);
	assert.ok(
		!versions.includes("v8.2-canary.5"),
		"canary excluded from candidates",
	);
	assert.ok(versions.includes("v8.2"), "stable included");
	assert.equal(
		latestVersion,
		"v8.2-canary.5",
		"latestVersion still tracks newest tag",
	);
});

test("github-releases: canary lastSeenVersion does not suppress stable releases", async () => {
	// regression: next.js with lastSeenVersion v16.3.0-canary.86 produced 0
	// stable candidates. The canary tag is newer than stables → position-based
	// filter found "nothing newer." Now: prereleases are filtered, so stable
	// releases still surface even when since is a canary tag.
	mockFetch([
		{
			tag_name: "v16.3.0-canary.86",
			published_at: "2026-07-03T00:00:00Z",
			body: "c",
			html_url: "uc",
			prerelease: true,
		},
		{
			tag_name: "v16.2.0",
			published_at: "2026-07-02T00:00:00Z",
			body: "stable2",
			html_url: "us2",
		},
		{
			tag_name: "v16.1.0",
			published_at: "2026-06-01T00:00:00Z",
			body: "stable1",
			html_url: "us1",
		},
	]);
	const { entries } = await fetchGithubReleases(
		"r",
		desc("o/r"),
		"v16.3.0-canary.86",
	);
	// canary since not in stable list → we collect all stable releases
	assert.ok(
		entries.find((e) => e.version === "v16.2.0"),
		"stable 16.2.0 surfaces",
	);
	assert.ok(
		entries.find((e) => e.version === "v16.1.0"),
		"stable 16.1.0 surfaces",
	);
});

test("github-releases: retries 403 twice then succeeds → entries returned", async () => {
	let calls = 0;
	global.fetch = async () => {
		calls++;
		if (calls < 3) return { ok: false, status: 403, json: async () => ({}) };
		return {
			ok: true,
			status: 200,
			json: async () => [
				{
					tag_name: "v1.0",
					published_at: "2026-07-01T00:00:00Z",
					body: "b",
					html_url: "u",
				},
			],
		};
	};
	// stub setTimeout so the backoff is instant
	const origSetTimeout = global.setTimeout;
	global.setTimeout = (fn) => fn();
	try {
		const { entries } = await fetchGithubReleases("r", desc("o/r"), null);
		assert.equal(calls, 3, "retried twice before succeeding");
		assert.equal(entries.length, 1);
	} finally {
		global.setTimeout = origSetTimeout;
	}
});

test("github-releases: 404 with no GITHUB_TOKEN → error includes private-repo hint", async () => {
	global.fetch = async () => ({
		ok: false,
		status: 404,
		json: async () => ({}),
	});
	const origToken = process.env.GITHUB_TOKEN;
	delete process.env.GITHUB_TOKEN;
	try {
		await assert.rejects(
			fetchGithubReleases("r", desc("private/repo"), null),
			(e) => /private repo.*set GITHUB_TOKEN/i.test(e.message),
		);
	} finally {
		if (origToken) process.env.GITHUB_TOKEN = origToken;
	}
});

test("github-releases: 404 with GITHUB_TOKEN set → no private-repo hint", async () => {
	global.fetch = async () => ({
		ok: false,
		status: 404,
		json: async () => ({}),
	});
	const origToken = process.env.GITHUB_TOKEN;
	process.env.GITHUB_TOKEN = "ghp_test";
	try {
		await assert.rejects(
			fetchGithubReleases("r", desc("some/repo"), null),
			(e) => !/private repo/i.test(e.message),
		);
	} finally {
		if (origToken) process.env.GITHUB_TOKEN = origToken;
		else delete process.env.GITHUB_TOKEN;
	}
});
