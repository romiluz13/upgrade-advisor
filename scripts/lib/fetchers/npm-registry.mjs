// npm-registry fetcher: GET https://registry.npmjs.org/{pkg} → entries newer
// than `since`. Filters by publish date: finds the date of the `since` version
// in the `time` map, returns versions published after it (newest-first).
//
// Resilience rules (learned from real-world testing — see test fixtures):
//   - If `since` isn't in the `time` map (e.g. a pre-seeded version that
//     doesn't exist on npm), fall back to "last 30 days of stable releases"
//     instead of dumping the entire history.
//   - Dev / experimental / canary / rc builds are filtered OUT by default —
//     they're noise for upgrade advisories. (Callers that want them can pass
//     a flag in the future.)
//   - Cap at 100 entries to keep the candidate set bounded.
//
// The registry carries no per-version changelog text, so notes are empty and
// the url points to the npm package page. Throws on non-2xx.

const PRERELEASE =
	/-(dev|experimental|canary|rc|alpha|beta|pre|snapshot|nightly)\b/i;
const MAX_ENTRIES = 100;
const RECENT_DAYS = 30;
const ONE_DAY_MS = 86400000;

export async function fetchNpmRegistry(_tech, descriptor, since) {
	const name = descriptor.name;
	const res = await fetch(
		`https://registry.npmjs.org/${encodeURIComponent(name)}`,
	);
	if (!res.ok) throw new Error(`npm registry ${res.status} for ${name}`);
	const data = await res.json();
	const times = data.time || {};
	const versions = Object.keys(data.versions || {});
	let entries = versions
		.map((v) => ({
			version: v,
			date: (times[v] || "").slice(0, 10),
			notes: "",
			url: `https://www.npmjs.com/package/${name}/v/${v}`,
		}))
		.filter((e) => e.date)
		.filter((e) => !PRERELEASE.test(e.version)); // drop dev/canary/rc noise

	const sinceDate = since ? times[since] : null;
	if (sinceDate) {
		entries = entries.filter((e) => (times[e.version] || "") > sinceDate);
	} else if (since) {
		// `since` version not in the registry (e.g. pre-seeded 7.0.0 for a pkg
		// that doesn't have it). Fall back to last RECENT_DAYS of stable releases
		// instead of dumping the entire history.
		const cutoff = new Date(
			Date.now() - RECENT_DAYS * ONE_DAY_MS,
		).toISOString();
		entries = entries.filter((e) => (times[e.version] || "") >= cutoff);
	}
	// (since == null → first run: orchestrator seeds, entries ignored anyway)

	entries.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
	entries = entries.slice(0, MAX_ENTRIES);
	const latestVersion = data["dist-tags"]?.latest ?? null;
	return { entries, latestVersion };
}
