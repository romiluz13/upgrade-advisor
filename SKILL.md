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
# SKILL_DIR = the directory this SKILL.md lives in (the agent resolves this
# from the skill's install path; do NOT use $0 — this isn't a shell script).
PROJECT="$1"                                 # the project to advise

# Phase 1 — Collect (scripted, no LLM)
RUN_DIR="$(node "$SKILL_DIR/scripts/collect.mjs" "$PROJECT")"
# collect.mjs writes: stack.json, candidates.jsonl, errors.json,
# usage-profiles.json, git-window.txt into $RUN_DIR.

# Phase 2 — Advise (agent-driven)
#   1. Read $RUN_DIR/candidates.jsonl (one JSON object per line).
#   2. Usage profiles + git window are already in $RUN_DIR
#      (usage-profiles.json, git-window.txt).
#   3. Judge each candidate in $RUN_DIR/candidates.jsonl into a tier:
#        - HIGH: touches an API this project uses (per usage-profiles.json) OR
#                carries a breaking-change flag affecting your code.
#        - MEDIUM: relevant to the project's tech but no direct API hit found;
#                  review-worthy but not urgent.
#        - LOW: minor/patch release with no breaking changes and no API hit.
#        - SKIPPED: not relevant to your usage at all.
#      Weight usage-profile hits + git-window activity: if you've been working
#      in areas a release touches, bump the tier.
#   4. Write judged entries to $RUN_DIR/judged-entries.json. If candidates.jsonl
#      is empty, write `[]` and skip to step 5. Otherwise write a JSON array of:
#        [
#          { "tech": "...", "version": "...", "date": "...", "notes": "...",
#            "url": "...", "tier": "high|medium|low|skipped",
#            "why": "...",   // for high/medium: cites the usage-profile hit or git area
#            "upgradePlan": { "from": "...", "to": "...", "manifestLine": "...", "breaking": "..." } | null
#          }
#        ]
#      Every field that came from a source keeps its source. Never invent
#      versions, dates, or why-reasons (Output Law 1 + 2).
#
#      SKILL UPDATES (v2): if a candidate's tech is a skill source repo
#      (owner/repo format, e.g. mattpocock/skills — from the skills lockfile),
#      cross-reference $RUN_DIR/skills-installed.json to see which skills you
#      have installed from that source. The release notes typically name which
#      skills changed (mattpocock uses changesets). Judge relevance by:
#        - Did the release touch a skill you have installed? (check notes vs
#          skills-installed.json)
#        - Is the change breaking for that skill's workflow?
#        - The "why" cites: "You have <skill> installed. <nature of change>."
#      The upgrade plan format for skills is different from dependencies:
#        upgradePlan.manifestLine = "npx skills update <skill-name>"
#      (not a package.json line — skills aren't in package.json). If the
#      release touches multiple installed skills, list the most impactful one;
#      the full list is in the release notes.
#      Example write:
#        cat > "$RUN_DIR/judged-entries.json" <<'EOF'
#        [ ... ]
#        EOF
#   5. Render + write the report:
#        node "$SKILL_DIR/scripts/report.mjs" "$PROJECT" "$RUN_DIR/judged-entries.json" "$RUN_DIR/errors.json"
#      On a first run (seeding — no prior lastSeenVersion for any tech), the
#      report opens with a 🌱 first-run banner explaining the baseline was seeded.
#   6. Commit + track:
#        a. Open one GitHub Issue per high-relevance entry:
#             node "$SKILL_DIR/scripts/open-issues.mjs" "$PROJECT" "$RUN_DIR/judged-entries.json"
#           (skips gracefully if not GitHub / gh not authed — the report still lands.)
#        b. Update lastRun in state (only after the report is written + issues opened):
#             node "$SKILL_DIR/scripts/bump-last-run.mjs" "$PROJECT"
#        c. Commit the run artifacts to the project's git — ONLY if
#           .upgrade-advisor/config.yml has autoCommit: true (default false = skip):
#             git -C "$PROJECT" add .upgrade-advisor/state.json .upgrade-advisor/reports/
#             git -C "$PROJECT" commit -m "chore(upgrade-advisor): weekly report <YYYY-Www>"
#      lastRun updates ONLY on a successful commit — a failed week retries cleanly
#      (idempotency: Phase 1 only re-fetches newer-than-lastSeenVersion entries).
#
#   7. Print the stdout summary (output contract — ALWAYS, this is the delivery):
#      After the full pipeline, print this exact format to stdout. This is the
#      ONLY thing a cron/headless user sees — the report file alone isn't
#      delivery. Construct it from the judged entries you just created.
#
#      When there are HIGH items:
#        Upgrade Advisor — <YYYY-Www>
#
#        Verdict: ACTION NEEDED (<N> HIGH upgrade<N?s>)
#
#        HIGH:
#        - <tech> <version> — <one-line why (from e.why, ≤100 chars)>
#        - <tech> <version> — <one-line why>
#
#        <N> HIGH · <N> MEDIUM · <N> LOW · <N> skipped
#        Report: <path-to-report.md>
#
#      When there are NO HIGH items:
#        Upgrade Advisor — <YYYY-Www>
#
#        Verdict: No action needed this week
#
#        0 HIGH · <N> MEDIUM · <N> LOW · <N> skipped
#        Report: <path-to-report.md>
#
#      Rules for the summary:
#      - The "Verdict" line is the scannable signal — one glance tells you
#        whether action is needed. Always present.
#      - HIGH items get title + one-line why (from the e.why you wrote in step 4).
#        Truncate the why to ~100 chars if longer. Enough to act on without
#        opening the file.
#      - MEDIUM/LOW/skipped are counts only. Detail is in the report.
#      - Report path is always the last line — so you know where to go.
#      - On a first-run seed (no candidates): "Verdict: Baseline seeded — no
#        upgrades to review yet. Real deltas appear next week."
```

> All seven tickets are wired: the full pipeline runs end-to-end — derive stack, fetch changelog entries, profile usage + git window, judge into tiers, render the report, open GitHub Issues for high-relevance upgrades, bump lastRun, and commit. Trigger setup (ticket 07) documents agent-agnostic headless invocation for Pi, Claude Code, Codex, Cursor Automations, and OpenCode, plus a reusable GitHub Actions workflow. The skill is production-usable today.

## Output laws (cite-or-die)

These are non-negotiable. A run that violates a law is a failed run.

1. **No invented metrics.** Every version number, date, upvote count, adoption figure, or engagement number in the report must come from a fetched source. If you don't have the data, you don't write the number. Never estimate.
2. **Cite or die.** Every changelog entry in the report carries a link to its source. Every "why it matters here" claim traces to a concrete usage profile hit or a git commit. No unsourced assertions.
3. **The report is the truth.** The committed `reports/<YYYY-Www>.md` is the canonical artifact. The stdout summary (step 7) is the delivery teaser — it must match the report. The agent's other terminal chatter is not.
4. **A run never fails wholesale.** A single broken source is reported in-place (`⚠ source fetch failed`); other technologies are still advised. Never abort the whole run on a per-tech failure.
5. **Idempotency.** Re-running a week only re-fetches what's newer than `lastSeenVersion`. Never re-report an entry already shown. `lastRun` updates only on a successful Phase 2 commit.
6. **No auto-apply.** The skill proposes upgrade plans. It never bumps a manifest, opens an upgrade branch, or runs tests on its own.

## Files

```
upgrade-advisor/
├── SKILL.md                 # this file — the run contract + laws + judgment guidance
├── sources.yaml             # curated tech → changelog source map
├── scripts/
│   ├── collect.mjs          # Phase 1 (CLI: stack + changelog + profiles + git window)
│   ├── usage-profile.mjs    # Phase 2 input: per-tech usage profile (CLI)
│   ├── report.mjs           # Phase 2: render report from judged entries (CLI)
│   ├── git-since-last-run.sh # Phase 2 input: commit log since lastRun
│   └── lib/                 # the implementation (fetchers, resolver, state, etc.)
└── references/
    ├── source-map.md        # how to maintain sources.yaml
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
