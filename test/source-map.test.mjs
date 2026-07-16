// Test seam: source-map lookup — curated entries resolve, unknown returns null.
import { test } from "node:test";
import assert from "node:assert/strict";
import { lookupSource, loadSourceMap } from "../scripts/lib/source-map.mjs";

test("lookupSource: curated techs resolve to their descriptor", async () => {
	assert.deepEqual(await lookupSource("pi"), {
		type: "github-releases",
		repo: "earendil-works/pi-coding-agent",
	});
	assert.deepEqual(await lookupSource("mongodb"), {
		type: "changelog-url",
		url: "https://www.mongodb.com/docs/atlas/changelog/",
	});
});

test("lookupSource: unknown tech returns null (fallback chain handles it)", async () => {
	assert.equal(await lookupSource("some-random-pkg"), null);
});

test("loadSourceMap: returns the parsed map object", async () => {
	const map = await loadSourceMap();
	assert.ok(map.pi, "pi should be in the map");
	assert.ok(map.mongodb, "mongodb should be in the map");
});
