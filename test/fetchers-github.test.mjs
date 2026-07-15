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
