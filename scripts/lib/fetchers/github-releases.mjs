// github-releases fetcher: GET GitHub Releases API → entries newer than `since`.
// https://api.github.com/repos/{owner}/{repo}/releases
//
// The API returns releases newest-first. We collect STABLE releases until we
// reach the last-seen tag (exclusive). Prereleases (canary/dev/rc/alpha/beta)
// are filtered OUT of candidates — they're noise for upgrade advisories and a
// canary `lastSeenVersion` would otherwise suppress real stable releases
// (learned from real-world testing: next.js with a canary lastSeenVersion
// produced 0 stable candidates).
//
// Resilience: if `since` is a prerelease or isn't found in the release list,
// we still collect stable releases (up to MAX_ENTRIES) rather than dumping
// the entire history or returning nothing.
//
// latestVersion = the newest release tag (stable or prerelease, matches what
// the user would see as "latest"). Throws on non-2xx.

const NOTES_LIMIT = 2000;
const PRERELEASE =
	/-(dev|experimental|canary|rc|alpha|beta|pre|snapshot|nightly)\b/i;
const MAX_ENTRIES = 100;

export async function fetchGithubReleases(_tech, descriptor, since) {
	const { repo } = descriptor;
	const url = `https://api.github.com/repos/${repo}/releases?per_page=100`;
	const headers = {
		Accept: "application/vnd.github+json",
		"X-GitHub-Api-Version": "2022-11-28",
		...(process.env.GITHUB_TOKEN
			? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` }
			: {}),
	};

	// Retry on 403/429 (rate limit) up to 3 times with backoff (2s, 4s, 8s).
	let res;
	for (let attempt = 0; attempt < 3; attempt++) {
		res = await fetch(url, { headers });
		if (res.ok || (res.status !== 403 && res.status !== 429)) break;
		if (attempt < 2) await sleep([2000, 4000, 8000][attempt]);
	}

	if (!res.ok) {
		if (res.status === 404 && !process.env.GITHUB_TOKEN) {
			throw new Error(
				`GitHub Releases 404 for ${repo} — if this is a private repo, set GITHUB_TOKEN`,
			);
		}
		throw new Error(`GitHub Releases ${res.status} for ${repo}`);
	}

	const releases = await res.json();
	const published = releases.filter((r) => r.tag_name && !r.draft);

	// Filter to stable releases for candidates (prereleases are noise).
	const stable = published.filter(
		(r) => !r.prerelease && !PRERELEASE.test(r.tag_name),
	);

	const entries = [];
	for (const r of stable) {
		if (since && r.tag_name === since) break;
		entries.push({
			version: r.tag_name,
			date: (r.published_at || "").slice(0, 10),
			notes: (r.body || "").slice(0, NOTES_LIMIT),
			url: r.html_url,
		});
		if (entries.length >= MAX_ENTRIES) break;
	}
	// If `since` was a prerelease (not in the stable list), we never hit the
	// break — that's fine: we collect all stable releases (capped). If `since`
	// was a stable tag not in this page (older than 100 releases), same thing.

	const latestVersion = published.length > 0 ? published[0].tag_name : null;
	return { entries, latestVersion };
}

function sleep(ms) {
	return new Promise((resolve) => setTimeout(resolve, ms));
}
