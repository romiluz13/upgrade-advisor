---
name: upgrade-advisor
description: Surfaces new changelog entries for a project's tech stack, judges each against how the project actually uses that tech and what changed recently, and writes a weekly upgrade-recommendation report with a ready-to-execute upgrade plan per relevant item. Runs per-project on a weekly schedule. Use when you want to keep up with releases of the technologies a project depends on, without email noise.
---

# Upgrade Advisor

Weekly, per-project changelog surveillance → upgrade recommendations.

## What it does

Each run, against one project:

1. **Collect** — derive the project's tech stack (manifests + overrides), fetch *new* changelog entries since `lastSeenVersion` per technology, write candidates.
2. **Advise** — profile how the project uses each technology, read the project's git log since `lastRun`, judge each candidate into high / medium / low, render the report, commit state + report, open a GitHub Issue per high-relevance upgrade.

State lives in `<project>/.upgrade-advisor/state.json` (committed); the report lands in `<project>/.upgrade-advisor/reports/<YYYY-Www>.md`.

## Run contract (the agent follows this)

```bash
SKILL_DIR="$(dirname "$(realpath "$0")")"   # or the dir this SKILL.md lives in
PROJECT="$1"                                 # the project to advise

# Phase 1 — Collect (scripted, no LLM)
RUN_DIR="$(node "$SKILL_DIR/scripts/collect.mjs" "$PROJECT")"

# Phase 2 — Advise (agent-driven)
#   1. Read $RUN_DIR/candidates.jsonl
#   2. For each tech with candidates, build a usage profile:
#        node "$SKILL_DIR/scripts/usage-profile.mjs" "$PROJECT" "<tech>"
#   3. Read what changed since last run:
#        "$SKILL_DIR/scripts/git-since-last-run.sh" "$PROJECT"
#   4. Judge each candidate (high / med / low) against usage + git activity + breaking-change flags.
#   5. Render + write the report:
#        node "$SKILL_DIR/scripts/report.mjs" "$PROJECT" "$RUN_DIR/candidates.jsonl"
#   6. Commit state.json + the new report; open a GitHub Issue per high-relevance item (if GitHub + gh authed).
```

> Tickets 02–04 are wired: `collect.mjs` derives the tech stack, fetches new changelog entries, and now also writes per-tech usage profiles + the git window since lastRun to the run dir. Tickets 05–06 wire the relevance judgment + report rendering and the issue-opening/state-commit tail. Until then candidates are real but the report renders them as a raw list — the spine runs end-to-end today.

## Output laws (cite-or-die)

These are non-negotiable. A run that violates a law is a failed run.

1. **No invented metrics.** Every version number, date, upvote count, adoption figure, or engagement number in the report must come from a fetched source. If you don't have the data, you don't write the number. Never estimate.
2. **Cite or die.** Every changelog entry in the report carries a link to its source. Every "why it matters here" claim traces to a concrete usage profile hit or a git commit. No unsourced assertions.
3. **The report is the truth.** The committed `reports/<YYYY-Www>.md` is the canonical artifact. The agent's terminal chatter is not.
4. **A run never fails wholesale.** A single broken source is reported in-place (`⚠ source fetch failed`); other technologies are still advised. Never abort the whole run on a per-tech failure.
5. **Idempotency.** Re-running a week only re-fetches what's newer than `lastSeenVersion`. Never re-report an entry already shown. `lastRun` updates only on a successful Phase 2 commit.
6. **No auto-apply.** The skill proposes upgrade plans. It never bumps a manifest, opens an upgrade branch, or runs tests on its own.

## Files

```
upgrade-advisor/
├── SKILL.md                 # this file — the run contract + laws
├── scripts/
│   ├── collect.mjs          # Phase 1 (stub → real in tickets 02/03)
│   ├── report.mjs           # Phase 2 render (stub → real in ticket 05)
│   └── lib/week.mjs         # ISO week helper
└── references/
    ├── source-map.md        # how to maintain sources.yaml (ticket 03)
    └── trigger-setup.md     # per-harness headless invocation (ticket 07)
```

Per-project (generated, mostly committed):

```
<project>/.upgrade-advisor/
├── state.json               # { tech: { lastSeenVersion, lastRun }, lastRun }  — committed
├── overrides.yml            # add/remove techs from the auto-derived stack     — committed
├── reports/<YYYY-Www>.md    # the weekly report you read                       — committed
└── run-<ts>/candidates.jsonl                                                 — gitignored
```
