// npm-registry fetcher: GET https://registry.npmjs.org/{pkg} → entries newer
// than `since`. Filters by publish date: finds the date of the `since` version
// in the `time` map, returns versions published after it (newest-first).
// The registry carries no per-version changelog text, so notes are empty and
// the url points to the npm package page. Throws on non-2xx.

export async function fetchNpmRegistry(_tech, descriptor, since) {
  const name = descriptor.name;
  const res = await fetch(`https://registry.npmjs.org/${encodeURIComponent(name)}`);
  if (!res.ok) throw new Error(`npm registry ${res.status} for ${name}`);
  const data = await res.json();
  const times = data.time || {};
  const sinceDate = since ? times[since] : null;
  const versions = Object.keys(data.versions || {});
  let entries = versions
    .map((v) => ({
      version: v,
      date: (times[v] || "").slice(0, 10),
      notes: "",
      url: `https://www.npmjs.com/package/${name}/v/${v}`,
    }))
    .filter((e) => e.date);
  if (sinceDate) {
    entries = entries.filter((e) => (times[e.version] || "") > sinceDate);
  }
  entries.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  const latestVersion = data["dist-tags"]?.latest ?? null;
  return { entries, latestVersion };
}
