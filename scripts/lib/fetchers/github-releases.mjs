// github-releases fetcher: GET GitHub Releases API → entries newer than `since`.
// https://api.github.com/repos/{owner}/{repo}/releases
// The API returns releases newest-first; we collect until we reach the
// last-seen tag (exclusive) — those are the new releases since the last run.
// latestVersion = the newest release tag. Throws on non-2xx (orchestrator →
// "source fetch failed"). Notes truncated; full body at the url.

const NOTES_LIMIT = 2000;

export async function fetchGithubReleases(_tech, descriptor, since) {
  const { repo } = descriptor;
  const res = await fetch(`https://api.github.com/repos/${repo}/releases?per_page=100`, {
    headers: {
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      ...(process.env.GITHUB_TOKEN ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}),
    },
  });
  if (!res.ok) {
    throw new Error(`GitHub Releases ${res.status} for ${repo}`);
  }
  const releases = await res.json();
  const published = releases.filter((r) => r.tag_name && !r.draft);
  const entries = [];
  for (const r of published) {
    if (since && r.tag_name === since) break;
    entries.push({
      version: r.tag_name,
      date: (r.published_at || "").slice(0, 10),
      notes: (r.body || "").slice(0, NOTES_LIMIT),
      url: r.html_url,
    });
  }
  const latestVersion = published.length > 0 ? published[0].tag_name : null;
  return { entries, latestVersion };
}
