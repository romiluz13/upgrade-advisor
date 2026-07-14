# 03 — Changelog collection + source map + fallback

**What to build:** the part of Phase 1 that fetches new changelog entries. A curated source map (shipped with the skill) maps each known technology to its real changelog source descriptor; unknown technologies fall back to GitHub Releases (repo slug resolved from package name) then npm / PyPI registry version history. For each technology in the resolved stack, fetch only entries newer than `lastSeenVersion` (from committed `state.json`), write them to the candidates scratch file, and bump `lastSeenVersion` in state. Idempotent: re-running with unchanged state produces zero new candidates. Per-tech failures are isolated and reported in-place; one broken source does not abort the run.

**Blocked by:** 02 — Stack derivation + overrides.

**Status:** ready-for-agent

- [ ] Curated source map file exists and maps known technologies to changelog source descriptors.
- [ ] Unknown technologies resolve via GitHub Releases, then npm/PyPI fallback.
- [ ] Only entries newer than `lastSeenVersion` are fetched; older entries are never re-reported.
- [ ] `lastSeenVersion` is bumped in `state.json` after a successful fetch.
- [ ] A tech whose source is unreachable is marked `⚠ source fetch failed` and skipped; other techs still collected.
- [ ] A tech with no resolvable source is marked `⚠ no changelog source` and skipped.
- [ ] Idempotency: re-running with unchanged state yields zero new candidates.
- [ ] Fixture tests use a fake/recorded changelog source to assert correct new-entry detection and state bumping.
