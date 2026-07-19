// makeResolver(lookupSource, { fetchNpmMetadata }) → async (tech) → descriptor | descriptor[] | null.
//
// Resolution order:
//   1. curated source map (lookupSource) — if a tech is listed, return its
//      descriptor ALONE (no registry net). Curated = trusted: the fallback
//      net risks surfacing a wrong package (e.g. the npm `pi` package ≠ the
//      Pi coding agent). If a curated source is temporarily down, the
//      resilient-error handling reports it in-place (⚠ source fetch failed)
//      rather than silently giving wrong data — a visible failure is better
//      than a silent wrong answer.
//   2. a Go-style module path github.com/owner/repo → github-releases + registry net.
//   3. otherwise a plain package name → fetch npm metadata for repository.url.
//      If a GitHub repo is found, prepend github-releases (rich notes) to the
//      chain: [github-releases(repo), npm-registry, pypi-registry].
//      If no repo URL or the fetch fails, [npm-registry, pypi-registry].
//
// The orchestrator (collect-changelog.mjs) walks the array and uses the first
// descriptor that yields entries. GitHub-first means npm packages with a GitHub
// repo get rich release notes instead of empty npm-registry bullets.

export function makeResolver(lookupSource, { fetchNpmMetadata } = {}) {
	return async (tech) => {
		const curated = await lookupSource(tech);
		const gh = tech.match(/^github\.com\/([^/]+\/[^/]+)$/);

		const registryNet = [
			{ type: "npm-registry", name: tech },
			{ type: "pypi-registry", name: tech },
		];

		// curated = trusted source, no fallback net (avoids surfacing wrong packages)
		if (curated) return [curated];
		if (gh) return [{ type: "github-releases", repo: gh[1] }, ...registryNet];

		// bare owner/repo (no @ prefix, one slash) — GitHub shorthand from the
		// skills lockfile (e.g. mattpocock/skills). Resolve to github-releases,
		// no registry net (it's a GitHub repo, not a package name).
		const bareRepo = tech.match(/^([^/@\s]+)\/([^/@\s]+)$/);
		if (bareRepo) return [{ type: "github-releases", repo: tech }];

		// plain package name — try to find a GitHub repo via npm metadata for notes
		if (fetchNpmMetadata) {
			try {
				const meta = await fetchNpmMetadata(tech);
				const repo = extractGithubRepo(meta?.repository);
				if (repo) {
					return [{ type: "github-releases", repo }, ...registryNet];
				}
			} catch {
				// metadata fetch failed — fall through to registry net
			}
		}
		return registryNet;
	};
}

// Extract "owner/repo" from an npm repository field (string or {url} object).
// Returns null if not a GitHub repo or can't be parsed.
function extractGithubRepo(repository) {
	if (!repository) return null;
	const url = typeof repository === "string" ? repository : repository.url;
	if (!url) return null;
	// https://github.com/owner/repo(.git)  or  git+https://...  or  git@github.com:owner/repo
	const m = url.match(
		/github\.com[:/]([^/]+)\/([^/\s.]+?)(?:\.git)?(?:[/?#]|$)/,
	);
	return m ? `${m[1]}/${m[2]}` : null;
}
