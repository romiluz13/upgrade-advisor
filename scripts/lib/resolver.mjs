// makeResolver(lookupSource) → async (tech) → descriptor | descriptor[] | null.
//
// Resolution order:
//   1. curated source map (lookupSource) — if a tech is listed, return its
//      single descriptor (the canonical source, no fallback needed).
//   2. a Go-style module path github.com/owner/repo → github-releases with
//      repo = owner/repo.
//   3. otherwise a plain package name → [npm-registry, pypi-registry] fallback
//      chain (npm tried first; if the package isn't on npm, pypi is tried).
//
// The orchestrator (collect-changelog.mjs) walks an array of descriptors and
// uses the first that yields entries.

export function makeResolver(lookupSource) {
	return async (tech) => {
		const curated = await lookupSource(tech);
		const gh = tech.match(/^github\.com\/([^/]+\/[^/]+)$/);

		// Build a fallback chain. The npm/PyPI registry net is ALWAYS appended so a
		// curated source whose fetcher isn't implemented yet (e.g. changelog-url)
		// still falls through to the package registry instead of hard-failing.
		const registryNet = [
			{ type: "npm-registry", name: tech },
			{ type: "pypi-registry", name: tech },
		];

		if (curated) return [curated, ...registryNet];
		if (gh) return [{ type: "github-releases", repo: gh[1] }, ...registryNet];
		return registryNet;
	};
}
