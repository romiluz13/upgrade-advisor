// Test seam: collectChangelog orchestration — injectable resolve + fetchers,
// no network. Asserts: since-version filtering, idempotency, resilient errors.
import { test } from "node:test";
import assert from "node:assert/strict";
import { collectChangelog } from "../scripts/lib/collect-changelog.mjs";

// A fake fetcher returning canned entries, optionally failing.
const fakeFetcher = (entries, latestVersion, opts = {}) => ({
	async fetch(_tech, _descriptor, _since) {
		if (opts.throw) throw new Error("boom");
		return { entries, latestVersion };
	},
});

const desc = (type, extra = {}) => ({ type, ...extra });

test("collectChangelog: fetches entries newer than lastSeenVersion, bumps state", async () => {
	const mongoEntries = [
		{
			tech: "mongodb",
			version: "8.1",
			date: "2026-06-01",
			notes: "a",
			url: "u1",
		},
		{
			tech: "mongodb",
			version: "8.2",
			date: "2026-07-01",
			notes: "b",
			url: "u2",
		},
	];
	const result = await collectChangelog(
		["mongodb"],
		{ mongodb: { lastSeenVersion: "8.0" } },
		{
			resolve: async () => desc("github-releases", { repo: "x/y" }),
			fetchers: { "github-releases": fakeFetcher(mongoEntries, "8.2") },
		},
	);
	assert.equal(result.candidates.length, 2);
	assert.equal(result.stateUpdates.mongodb, "8.2");
	assert.deepEqual(Object.keys(result.errors), []);
});

test("collectChangelog: idempotent — re-run with bumped state yields zero new candidates", async () => {
	const state = { mongodb: { lastSeenVersion: "8.2" } };
	// a real fetcher returns only entries newer than `since`; with since=8.2 (the
	// latest), there are none → 0 candidates (idempotent).
	const result = await collectChangelog(["mongodb"], state, {
		resolve: async () => desc("github-releases"),
		fetchers: { "github-releases": fakeFetcher([], "8.2") },
	});
	assert.equal(result.candidates.length, 0);
});

test("collectChangelog: a tech whose fetcher throws is marked 'source fetch failed'; others continue", async () => {
	const result = await collectChangelog(
		["mongodb", "next"],
		{
			mongodb: { lastSeenVersion: "0.0.0" },
			next: { lastSeenVersion: "0.0.0" },
		},
		{
			resolve: async (tech) => desc("github-releases", { repo: `o/${tech}` }),
			fetchers: {
				"github-releases": {
					async fetch(tech) {
						if (tech === "mongodb") throw new Error("network down");
						return {
							entries: [
								{
									tech,
									version: "15.1",
									date: "2026-07-01",
									notes: "n",
									url: "u",
								},
							],
							latestVersion: "15.1",
						};
					},
				},
			},
		},
	);
	assert.equal(result.errors.mongodb, "source fetch failed");
	assert.equal(result.candidates.length, 1);
	assert.equal(result.candidates[0].tech, "next");
	assert.equal(result.stateUpdates.next, "15.1");
});

test("collectChangelog: a tech with no resolvable source is marked 'no changelog source'", async () => {
	const result = await collectChangelog(
		["mystery-tech"],
		{},
		{
			resolve: async () => null,
			fetchers: {},
		},
	);
	assert.equal(result.errors["mystery-tech"], "no changelog source");
	assert.equal(result.candidates.length, 0);
});

test("collectChangelog: a descriptor whose type has no fetcher is 'no changelog source'", async () => {
	const result = await collectChangelog(
		["x"],
		{},
		{
			resolve: async () => desc("rss", { url: "https://example.com/feed" }),
			fetchers: {}, // no rss fetcher registered
		},
	);
	assert.equal(result.errors.x, "no changelog source");
});

test("collectChangelog: fallback chain — first failing source is skipped, next succeeds", async () => {
	const result = await collectChangelog(
		["some-pkg"],
		{ "some-pkg": { lastSeenVersion: "0.0.0" } },
		{
			resolve: async () => [
				desc("github-releases", { repo: "wrong/repo" }), // will throw
				desc("npm-registry", { name: "some-pkg" }), // succeeds
			],
			fetchers: {
				"github-releases": {
					async fetch() {
						throw new Error("404");
					},
				},
				"npm-registry": fakeFetcher(
					[{ version: "1.2.0", date: "2026-07-01", notes: "n", url: "u" }],
					"1.2.0",
				),
			},
		},
	);
	assert.equal(result.candidates.length, 1);
	assert.equal(result.candidates[0].version, "1.2.0");
	assert.equal(result.stateUpdates["some-pkg"], "1.2.0");
	assert.deepEqual(Object.keys(result.errors), []);
});

test("collectChangelog: fallback chain — all sources fail → 'source fetch failed'", async () => {
	const result = await collectChangelog(
		["bad"],
		{},
		{
			resolve: async () => [desc("github-releases"), desc("npm-registry")],
			fetchers: {
				"github-releases": {
					async fetch() {
						throw new Error("x");
					},
				},
				"npm-registry": {
					async fetch() {
						throw new Error("y");
					},
				},
			},
		},
	);
	assert.equal(result.errors.bad, "source fetch failed");
});

test("collectChangelog: first run (since=null) seeds state to latest, surfaces zero candidates", async () => {
	const entries = [
		{ version: "8.1", date: "2026-06-01", notes: "a", url: "u1" },
		{ version: "8.2", date: "2026-07-01", notes: "b", url: "u2" },
	];
	const result = await collectChangelog(
		["mongodb"],
		{},
		{
			resolve: async () => desc("github-releases"),
			fetchers: { "github-releases": fakeFetcher(entries, "8.2") },
		},
	);
	assert.equal(result.candidates.length, 0, "first run seeds, no history dump");
	assert.equal(result.stateUpdates.mongodb, "8.2");
});
