# 06 — Prefer GitHub releases for notes (npm packages with a GitHub repo)

**What to build:** the resolver, for a plain package name (not in the curated map, not a `github.com/...` path), fetches the npm registry metadata to find `repository.url` → `owner/repo`. If a GitHub repo exists, the fallback chain becomes `[github-releases(repo), npm-registry, pypi-registry]` (GitHub first, for rich notes). If no repo URL or GitHub 404s, the existing `[npm-registry, pypi-registry]` chain applies. This fills the empty `— [source]` bullets for react/typescript/etc. with real summaries. One extra npm-metadata fetch per tech per run (cheap; the registry caches).

**Blocked by:** None — can start immediately.

**Status:** ready-for-agent

- [ ] `makeResolver` gains a metadata-fetch step for plain package names: npm registry → `repository.url` → `owner/repo`.
- [ ] A package with a GitHub repo → fallback chain starts with `github-releases(repo)`.
- [ ] A package with no repo URL → existing `[npm-registry, pypi-registry]` chain.
- [ ] A package whose GitHub 404s → falls through to npm-registry (orchestrator's existing fallback).
- [ ] Curated `sources.yaml` entries still win (no metadata fetch for curated techs).
- [ ] Tested with mocked npm metadata: repo-found → github-first chain; no-repo → npm/pypi chain.
