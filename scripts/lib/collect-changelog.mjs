// collectChangelog(stack, state, { resolve, fetchers }) →
//   { candidates, stateUpdates, errors }
//
// For each technology in the stack:
//   1. resolve(tech) → one descriptor OR an array of descriptors (fallback chain:
//      first that yields a successful fetch wins).
//   2. fetch(tech, descriptor, sinceVersion) → { entries, latestVersion }.
//      THE FETCHER OWNS SINCE-FILTERING — it knows the version scheme (semver,
//      date-ordered releases, monorepo tags) and returns only entries newer than
//      sinceVersion. The orchestrator does NOT re-filter by string comparison
//      (string compare breaks for tags like `langchain==1.3.8` vs `1.3.13`).
//   3. first run (sinceVersion == null): seed state to latestVersion, surface
//      zero candidates (the skill reports UPDATES, not full history).
//   4. latestVersion bumps state[tech].lastSeenVersion (idempotency).
//
// Resilient: a per-tech fetch failure or unresolvable source is recorded in
// `errors` and skipped; other technologies are still collected. The run never
// fails wholesale.
//
// A candidate: { tech, version, date, notes, url }.

export async function collectChangelog(stack, state, { resolve, fetchers }) {
  const candidates = [];
  const stateUpdates = {};
  const errors = {};

  for (const tech of stack) {
    const sinceVersion = state[tech]?.lastSeenVersion ?? null;
    let descriptors;
    try {
      const r = await resolve(tech);
      descriptors = r == null ? [] : Array.isArray(r) ? r : [r];
    } catch {
      errors[tech] = "no changelog source";
      continue;
    }
    if (descriptors.length === 0) {
      errors[tech] = "no changelog source";
      continue;
    }
    let collected = false;
    let lastError = null;
    for (const descriptor of descriptors) {
      const fetcher = fetchers[descriptor.type];
      if (!fetcher) {
        lastError = "no changelog source";
        continue;
      }
      try {
        const { entries, latestVersion } = await fetcher.fetch(tech, descriptor, sinceVersion);
        if (sinceVersion == null) {
          // first run: seed the baseline — record latestVersion, surface no candidates
          if (latestVersion) stateUpdates[tech] = latestVersion;
          collected = true;
          break;
        }
        // delta run: the fetcher already filtered to entries newer than since
        for (const e of entries) candidates.push({ ...e, tech });
        if (latestVersion) stateUpdates[tech] = latestVersion;
        collected = true;
        break;
      } catch {
        lastError = "source fetch failed";
        // try next descriptor in the fallback chain
      }
    }
    if (!collected) errors[tech] = lastError ?? "no changelog source";
  }
  return { candidates, stateUpdates, errors };
}
