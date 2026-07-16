// Test seam: makeResolver now accepts an optional fetchNpmMetadata to prefer
// GitHub releases (rich notes) when an npm package has a repository.url.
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
  const fakeMeta = async () => { throw new Error("network"); };
  const resolve = makeResolver(lookup, { fetchNpmMetadata: fakeMeta });
  assert.deepEqual(await resolve("some-pkg"), [
    { type: "npm-registry", name: "some-pkg" },
    { type: "pypi-registry", name: "some-pkg" },
  ]);
});
