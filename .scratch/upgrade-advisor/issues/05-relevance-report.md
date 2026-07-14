# 05 — Relevance judgment + report rendering

**What to build:** the Phase 2 LLM step. The agent reads the candidates, the per-tech usage summaries, and the git-diff window, then judges each new changelog entry into a tier (high / medium / low) by: does it touch APIs this project uses, is the user's recent git activity in related areas, and does it carry breaking-change flags. A report renderer turns the judged entries into the committed weekly markdown report — per technology, grouped by tier, each high/medium entry carrying a changelog summary, a "why it matters here" line, and a concrete upgrade plan (from→to version, manifest line to change, breaking-change/migration notes). The report follows the strict output laws (no invented metrics, cite-or-die).

**Blocked by:** 03 — Changelog collection + source map + fallback; 04 — Usage profiling + git-diff window.

**Status:** ready-for-agent

- [ ] Each candidate is judged into high / medium / low (or skipped as irrelevant) against usage + git-diff.
- [ ] Report is written to `reports/<YYYY-Www>.md`, grouped by technology then tier.
- [ ] High/medium entries include: changelog summary, why-it-matters-here, and upgrade plan (from→to version, manifest line, migration/breaking notes).
- [ ] Skipped/failed techs appear in-place with their `⚠` markers.
- [ ] Report renderer is snapshot-tested against a fixed set of judged entries.
- [ ] Golden-report check: a fixture project + fixture candidates produce a report with sane tier assignments and coverage (structural parity, not exact text).
