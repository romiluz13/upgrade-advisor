// Test seam: makeResolver — curated wins; github.com/... → github-releases;
// plain name → [npm-registry, pypi-registry] fallback chain.
import { test } from "node:test";
import assert from "node:assert/strict";
import { makeResolver } from "../scripts/lib/resolver.mjs";

const curated = {
	pi: { type: "github-releases", repo: "earendil-works/pi-coding-agent" },
};
const lookup = async (tech) => curated[tech] ?? null;

test("makeResolver: curated tech returns [curated, npm, pypi] — registry net appended", async () => {
	const resolve = makeResolver(lookup);
	assert.deepEqual(await resolve("pi"), [
		{ type: "github-releases", repo: "earendil-works/pi-coding-agent" },
		{ type: "npm-registry", name: "pi" },
		{ type: "pypi-registry", name: "pi" },
	]);
});

test("makeResolver: github.com/owner/repo path → [github-releases, npm, pypi]", async () => {
	const resolve = makeResolver(lookup);
	assert.deepEqual(await resolve("github.com/gin-gonic/gin"), [
		{ type: "github-releases", repo: "gin-gonic/gin" },
		{ type: "npm-registry", name: "github.com/gin-gonic/gin" },
		{ type: "pypi-registry", name: "github.com/gin-gonic/gin" },
	]);
});

test("makeResolver: plain unknown name → [npm-registry, pypi-registry]", async () => {
	const resolve = makeResolver(lookup);
	assert.deepEqual(await resolve("some-pkg"), [
		{ type: "npm-registry", name: "some-pkg" },
		{ type: "pypi-registry", name: "some-pkg" },
	]);
});
