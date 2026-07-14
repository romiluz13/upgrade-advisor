# 04 — Usage profiling + git-diff window

**What to build:** the Phase 2 inputs that ground relevance. A usage profiler builds a compact "how each technology is used here" summary by running targeted grep for each technology's APIs across the project's codebase (informed by manifests). A git helper produces the project's commit log since `lastRun` (from `state.json`). Both are deterministic, no LLM. Tested against a fixture codebase + fixture git repo.

**Blocked by:** 02 — Stack derivation + overrides.

**Status:** ready-for-agent

- [ ] Usage profiler takes a technology name + project path → a usage summary (which APIs/patterns the project actually uses).
- [ ] Git helper takes a `lastRun` timestamp → the project's commit log since that timestamp.
- [ ] Both outputs are structured for the Phase 2 judgment step to consume.
- [ ] A project that doesn't use a technology produces an empty usage summary for it (no crash).
- [ ] A project with no git changes since `lastRun` produces an empty commit window (no crash).
- [ ] Fixture tests assert expected usage summaries and commit windows.
