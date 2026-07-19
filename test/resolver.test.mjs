// Test seam: makeResolver now accepts an optional fetchNpmMetadata to prefer
// GitHub releases (rich notes) when an npm package has a repository.url.
import { test } from "node:test";
import assert from "node:assert/strict";
import { makeResolver } from "../scripts/lib/resolver.mjs";

const curated = {
	pi: { type: "github-releases", repo: "earendil-works/pi" },
};
const lookup = async (tech) => curated[tech] ?? null;

test("makeResolver: curated tech returns [curated] alone — no fallback net (avoids wrong packages)", async () => {
	const resolve = makeResolver(lookup);
	assert.deepEqual(await resolve("pi"), [
		{ type: "github-releases", repo: "earendil-works/pi" },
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

test("makeResolver: plain unknown name, no npm metadata → [npm-registry, pypi-registry]", async () => {
	const resolve = makeResolver(lookup, { fetchNpmMetadata: async () => null });
	assert.deepEqual(await resolve("some-pkg"), [
		{ type: "npm-registry", name: "some-pkg" },
		{ type: "pypi-registry", name: "some-pkg" },
	]);
});

test("makeResolver: plain name with npm repository.url → github-releases prepended for notes", async () => {
	const fakeMeta = async () => ({
		repository: { url: "https://github.com/facebook/react" },
	});
	const resolve = makeResolver(lookup, { fetchNpmMetadata: fakeMeta });
	assert.deepEqual(await resolve("react"), [
		{ type: "github-releases", repo: "facebook/react" },
		{ type: "npm-registry", name: "react" },
		{ type: "pypi-registry", name: "react" },
	]);
});

test("makeResolver: plain name, npm metadata has no repository → npm/pypi only", async () => {
	const fakeMeta = async () => ({ repository: undefined });
	const resolve = makeResolver(lookup, { fetchNpmMetadata: fakeMeta });
	assert.deepEqual(await resolve("some-pkg"), [
		{ type: "npm-registry", name: "some-pkg" },
		{ type: "pypi-registry", name: "some-pkg" },
	]);
});

test("makeResolver: npm metadata fetch throws → graceful fallback to npm/pypi", async () => {
	const fakeMeta = async () => {
		throw new Error("network");
	};
	const resolve = makeResolver(lookup, { fetchNpmMetadata: fakeMeta });
	assert.deepEqual(await resolve("some-pkg"), [
		{ type: "npm-registry", name: "some-pkg" },
		{ type: "pypi-registry", name: "some-pkg" },
	]);
});

test("makeResolver: curated tech does NOT fall through to npm on failure (dogfood regression)", async () => {
	// regression: pi is curated → github-releases. When that source 403s (rate
	// limit), the OLD code fell through to the npm `pi` package (v2.0.5, an
	// unrelated package) and silently gave wrong data. Curated = trusted: no
	// fallback net. A failure is reported in-place, not masked.
	const resolve = makeResolver(lookup);
	const chain = await resolve("pi");
	assert.equal(
		chain.length,
		1,
		"curated tech has one descriptor, no fallback net",
	);
	assert.equal(chain[0].type, "github-releases");
	assert.ok(
		!chain.find((d) => d.type === "npm-registry"),
		"no npm fallback for curated tech",
	);
});

test("makeResolver: bare owner/repo (skills lockfile shorthand) → github-releases only", async () => {
	// v2: skill source repos from the lockfile are bare owner/repo strings
	// (e.g. mattpocock/skills). No github.com/ prefix, no @ prefix. Resolve
	// directly to github-releases, no npm/PyPI net (it's a GitHub repo).
	const resolve = makeResolver(lookup);
	const chain = await resolve("mattpocock/skills");
	assert.equal(chain.length, 1);
	assert.equal(chain[0].type, "github-releases");
	assert.equal(chain[0].repo, "mattpocock/skills");
	assert.ok(
		!chain.find((d) => d.type === "npm-registry"),
		"no npm net for bare owner/repo",
	);
});
