// Test seam: npm-registry + pypi-registry fetchers — parse registry JSON into
// version entries, filter by since. Mocks global.fetch (no network).
import { test } from "node:test";
import assert from "node:assert/strict";
import { fetchNpmRegistry } from "../scripts/lib/fetchers/npm-registry.mjs";
import { fetchPypiRegistry } from "../scripts/lib/fetchers/pypi-registry.mjs";

const mockJson = (data) => {
	global.fetch = async () => ({
		ok: true,
		status: 200,
		json: async () => data,
	});
};

test("npm-registry: maps versions+time to entries, latest from dist-tags", async () => {
	mockJson({
		"dist-tags": { latest: "1.2.0" },
		versions: { "1.0.0": {}, "1.1.0": {}, "1.2.0": {} },
		time: {
			created: "2026-01-01T00:00:00Z",
			modified: "2026-07-01T00:00:00Z",
			"1.0.0": "2026-01-01T00:00:00Z",
			"1.1.0": "2026-06-01T00:00:00Z",
			"1.2.0": "2026-07-01T00:00:00Z",
		},
	});
	const { entries, latestVersion } = await fetchNpmRegistry(
		"pkg",
		{ type: "npm-registry", name: "pkg" },
		null,
	);
	assert.equal(latestVersion, "1.2.0");
	assert.equal(entries.length, 3);
	const v12 = entries.find((e) => e.version === "1.2.0");
	assert.equal(v12.date, "2026-07-01");
	assert.match(v12.url, /npmjs\.com\/package\/pkg/);
});

test("npm-registry: 404 throws (orchestrator marks 'source fetch failed')", async () => {
	global.fetch = async () => ({
		ok: false,
		status: 404,
		json: async () => ({}),
	});
	await assert.rejects(
		fetchNpmRegistry("nope", { type: "npm-registry", name: "nope" }, null),
	);
});

test("pypi-registry: maps releases to entries, latest from info.version", async () => {
	mockJson({
		info: { version: "4.6.0" },
		releases: {
			"4.4.0": [{ upload_time: "2026-03-01T00:00:00Z" }],
			"4.5.0": [{ upload_time: "2026-05-01T00:00:00Z" }],
			"4.6.0": [{ upload_time: "2026-07-01T00:00:00Z" }],
		},
	});
	const { entries, latestVersion } = await fetchPypiRegistry(
		"pkg",
		{ type: "pypi-registry", name: "pkg" },
		null,
	);
	assert.equal(latestVersion, "4.6.0");
	assert.equal(entries.length, 3);
	const v46 = entries.find((e) => e.version === "4.6.0");
	assert.equal(v46.date, "2026-07-01");
	assert.match(v46.url, /pypi\.org\/project\/pkg/);
});

test("pypi-registry: 404 throws", async () => {
	global.fetch = async () => ({
		ok: false,
		status: 404,
		json: async () => ({}),
	});
	await assert.rejects(
		fetchPypiRegistry("nope", { type: "pypi-registry", name: "nope" }, null),
	);
});

test("npm-registry: since filter — only versions published after the since version's date", async () => {
	mockJson({
		"dist-tags": { latest: "1.2.0" },
		versions: { "1.0.0": {}, "1.1.0": {}, "1.2.0": {} },
		time: {
			"1.0.0": "2026-01-01T00:00:00Z",
			"1.1.0": "2026-06-01T00:00:00Z",
			"1.2.0": "2026-07-01T00:00:00Z",
		},
	});
	const { entries } = await fetchNpmRegistry(
		"pkg",
		{ type: "npm-registry", name: "pkg" },
		"1.1.0",
	);
	assert.equal(entries.length, 1);
	assert.equal(entries[0].version, "1.2.0");
});

test("pypi-registry: since filter — only versions uploaded after the since version's date", async () => {
	mockJson({
		info: { version: "4.6.0" },
		releases: {
			"4.4.0": [{ upload_time: "2026-03-01T00:00:00Z" }],
			"4.5.0": [{ upload_time: "2026-05-01T00:00:00Z" }],
			"4.6.0": [{ upload_time: "2026-07-01T00:00:00Z" }],
		},
	});
	const { entries } = await fetchPypiRegistry(
		"pkg",
		{ type: "pypi-registry", name: "pkg" },
		"4.5.0",
	);
	assert.equal(entries.length, 1);
	assert.equal(entries[0].version, "4.6.0");
});
