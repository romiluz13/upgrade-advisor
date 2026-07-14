# 06 — Issue opening + state commit + resilient error handling

**What to build:** the run's commit + tracking tail. After judging, the skill commits the updated `state.json` + the new report to the project. For each high-relevance entry, it opens a GitHub Issue (via `gh`) with the entry's summary + upgrade plan as the body — but only when the repo is on GitHub and `gh` is authed; otherwise the Issue step is skipped and the report still lands. `lastRun` is updated in state only on a successful commit. Resilient error handling is finalized here end-to-end: a run never fails wholesale; per-tech and per-source failures are surfaced in the report, not raised as fatal.

**Blocked by:** 05 — Relevance judgment + report rendering.

**Status:** ready-for-agent

- [ ] `state.json` (with bumped `lastSeenVersion` per tech) and the new report are committed to the project.
- [ ] `lastRun` is updated only after a successful commit.
- [ ] One GitHub Issue is opened per high-relevance entry (when GitHub + `gh` auth available), body = summary + upgrade plan.
- [ ] On a non-GitHub repo or unauthed `gh`, the Issue step is skipped and the report is still written.
- [ ] A run with one or more broken sources completes and reports the failures in-place rather than aborting.
- [ ] Re-running a failed week does not re-report already-seen entries (idempotency holds through the commit tail).
