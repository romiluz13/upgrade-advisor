# 03 — First-run banner in the report

**What to build:** when a run is a seeding run (no prior `lastSeenVersion` for any tech in state), the report opens with a 🌱 banner explaining the baseline was seeded and to check back next week — instead of the bare "no new updates" that makes first-time users think the skill is broken. `collect-runner` sets an `isSeedRun` flag (true when state had no `lastSeenVersion` for any stack tech before this run) and passes it through to `renderReport`. The renderer opens with the banner when `isSeedRun` is true, regardless of whether there are candidates.

**Blocked by:** None — can start immediately.

**Status:** ready-for-agent

- [ ] `collect-runner` detects a seed run (no prior `lastSeenVersion` for any stack tech) and sets `isSeedRun: true`.
- [ ] `renderReport` accepts an `isSeedRun` flag; when true, the report opens with the 🌱 banner.
- [ ] A seed run with zero candidates → banner + "no new updates" (not just "no new updates").
- [ ] A non-seed run with zero candidates → "no new updates" (no banner).
- [ ] Tested: seed-run flag detection + banner rendering + non-seed-run no-banner.
