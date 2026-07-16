# 07 — GitHub fetcher: retry + private-repo hint + sources.yaml vercel fix

**What to build:** three runtime resilience fixes. (1) The github-releases fetcher retries on 403/429 up to 3 times with backoff (2s, 4s, 8s) before failing — so transient rate-limiting doesn't blank a tech's section. (2) On 404, the error message includes "if this is a private repo, set GITHUB_TOKEN" when no `GITHUB_TOKEN` env var is set — so the user knows how to fix it instead of seeing a generic "source fetch failed." The orchestrator passes this specific error through to the report's ⚠ section. (3) Remove the misleading `vercel` entry from `sources.yaml` (it maps to `changelog-url` with no fetcher; the npm `vercel` package isn't the platform changelog). `vercel` falls through to the npm/PyPI net honestly.

**Blocked by:** None — can start immediately.

**Status:** ready-for-agent

- [ ] github-releases fetcher retries 403/429 up to 3 times (2s/4s/8s backoff) before throwing.
- [ ] On 404 with no `GITHUB_TOKEN`, the error message includes the private-repo hint.
- [ ] `sources.yaml` no longer contains the `vercel` changelog-url entry.
- [ ] `vercel` (as a plain package name) falls through to the npm/PyPI net.
- [ ] Tested: mock fetch 403s twice then succeeds → entries returned; 404 + no token → hint in error; 404 + token → no hint.
- [ ] source-map test updated (vercel no longer curated).
