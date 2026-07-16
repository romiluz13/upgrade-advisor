// pypi-registry fetcher: GET https://pypi.org/pypi/{pkg}/json → entries newer
// than `since`. Filters by upload time: finds the upload time of the `since`
// version, returns versions uploaded after it (newest-first). Throws on non-2xx.

export async function fetchPypiRegistry(_tech, descriptor, since) {
  const name = descriptor.name;
  const res = await fetch(`https://pypi.org/pypi/${encodeURIComponent(name)}/json`);
  if (!res.ok) throw new Error(`PyPI ${res.status} for ${name}`);
  const data = await res.json();
  const releases = data.releases || {};
  const sinceDate = since && releases[since] ? releases[since][0]?.upload_time : null;
  let entries = Object.entries(releases)
    .map(([v, files]) => ({
      version: v,
      date: (files[0]?.upload_time || "").slice(0, 10),
      notes: "",
      url: `https://pypi.org/project/${name}/${v}/`,
    }))
    .filter((e) => e.date);
  if (sinceDate) {
    entries = entries.filter((e) => {
      const files = releases[e.version] || [];
      return (files[0]?.upload_time || "") > sinceDate;
    });
  }
  entries.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  const latestVersion = data.info?.version ?? null;
  return { entries, latestVersion };
}
