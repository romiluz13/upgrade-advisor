# Upgrade Advisor — v1 Spec (parent)

Status: ready-for-agent

## Problem Statement

I'm addicted to updates. I work with many technologies (MongoDB, LangChain, Pi, Vercel, Next.js, …) and I want to know when they ship changes — but not in my email, and not as firehose noise. I want to read each change, imagine how it works, and judge whether it's related to my code or copy-paste-worthy. Doing this manually across N technologies × M projects every week doesn't scale, and I inevitably miss releases that matter.

What I need is something that, once a week, automatically understands the tech stack of each project I point it at, finds the *new* changelog entries since last time, figures out which ones actually matter to *that* project's code (and what I've been changing lately), and hands me a readable recommendation with a ready-to-execute upgrade plan — opening a tracked issue for the ones I should act on.

## Solution

A cross-harness agent skill — **Upgrade Advisor** — invocable from Pi, Claude Code, Codex, Cursor, and OpenCode. It runs per-project on a weekly schedule (cron / GitHub Actions / Cursor Automation — trigger-agnostic). Each run:

1. Derives the project's tech stack from manifest files, plus a manual override file for technologies not in manifests.
2. Fetches only the **new** changelog entries per technology since the last run (curated source map first; GitHub Releases / npm / PyPI fallback), using committed per-project state so "what I've already seen" is reproducible across machines, CI, and teammates.
3. Profiles how the project *actually uses* each technology (targeted API grep) and reads the project's git log since the last run.
4. Judges each new entry's relevance (high / medium / low) against that usage + recent git activity + breaking-change flags.
5. Renders a committed weekly markdown report — per technology, grouped by tier, each high/medium entry carrying a changelog summary, a "why it matters here" line, and a concrete upgrade plan (from→to version, manifest line, migration/breaking notes).
6. Opens a GitHub Issue per **high**-relevance upgrade (when the repo is on GitHub and `gh` is authed), so the actionable stuff lives where the work happens.
7. Commits the updated state + report; the run never fails wholesale — a single tech's fetch failure is reported in-place, other techs still advised.

A later **v2** phase adds a community-brain enrichment layer (last30days-style engagement-scored multi-source signal: Reddit, HN, YouTube, web, Octocode) so "is it safe / is it hype" is grounded in real engagement data, not the model's guess. v2 is out of scope for this spec.

## User Stories

1. As a developer, I want to invoke the skill from any coding agent I use (Pi, Claude Code, Codex, Cursor, OpenCode), so that I'm not locked into one harness.
2. As a developer, I want the skill to run automatically once a week, so that I don't have to remember to check for updates.
3. As a developer, I want the skill to derive my project's tech stack from its manifest files automatically, so that it watches exactly what the project depends on with zero manual maintenance.
4. As a developer, I want to add technologies that don't appear in manifests (e.g. Pi, Vercel, an external API) via an override file, so that everything I depend on is tracked.
5. As a developer, I want to remove technologies from tracking via the same override file, so that transitive deps I don't care about don't clutter the report.
6. As a developer, I want the skill to remember which changelog entries it already showed me, so that each run only surfaces what's new.
7. As a developer, I want that "already seen" state committed to the repo, so that it's reproducible across my machines, CI, and teammates.
8. As a developer, I want the skill to fetch each technology's changelog from its canonical source, so that the signal is authoritative (not a web-search guess).
9. As a developer, I want unknown technologies to fall back to GitHub Releases / package registries automatically, so that new deps get covered without a source-map edit.
10. As a developer, I want the skill to know which of a technology's APIs my project actually calls, so that a changelog entry is judged against my real usage, not the technology in the abstract.
11. As a developer, I want the skill to read what I changed in the project since the last run, so that "you've been working in auth, and this release touched auth" surfaces high.
12. As a developer, I want each relevant changelog entry tiered (high / medium / low), so that I can scan the report and focus on what matters.
13. As a developer, I want a concrete upgrade plan per relevant entry (from→to version, manifest line to change, breaking-change/migration notes), so that I have a ready-to-execute recipe, not just a flag.
14. As a developer, I want the weekly report written as committed markdown in the project, so that I read it in my editor and old reports stay as history.
15. As a developer, I want a GitHub Issue opened automatically for each high-relevance upgrade, so that the actionable stuff is tracked where the work happens.
16. As a developer, I want a run to never fail wholesale — if one technology's changelog can't be fetched, the others still get advised, so that a single broken source doesn't blank my week.
17. As a developer, I want unreachable sources and unknown technologies reported in-place in the report, so that I can see what was skipped and why.
18. As a developer, I want the skill to work on non-GitHub repos and when `gh` isn't authed, so that it still writes the report (just skips the Issue step).
19. As a developer, I want the skill to run idempotently — re-running a failed week only re-fetches what's new, never re-reports — so that retries are safe.
20. As a developer, I want a relevance judgment to still run even when I made no git changes since last run, so that a release that matters to stable code still surfaces.
21. As a maintainer, I want a curated source map I can edit, so that I can point a technology at its real changelog feed and fix wrong sources.
22. As a maintainer, I want trigger setup docs per harness, so that I can wire the weekly cron / GitHub Action / Cursor Automation without reverse-engineering headless modes.
23. As a developer, I want the skill to be installable as a standard Agent Skills package, so that it loads in any compatible harness via the skills directory.

## Implementation Decisions

- **Skill shape — agent-orchestrated, script-assisted.** `SKILL.md` is the run contract the agent drives; deterministic work lives in helper scripts; the LLM does the relevance judgment. This follows the Pi Agent Skills standard (SKILL.md + scripts/ + references/), loads on-demand, and is harness-agnostic.
- **Two phases per run.**
  - *Phase 1 — Collect:* scripted, no LLM, idempotent. Reads manifests + override file → resolves the stack → fetches new changelog entries since `lastSeenVersion` → writes a candidates scratch file + bumps `lastSeenVersion` in state. Cheap, re-runnable, safe to retry.
  - *Phase 2 — Advise:* agent-driven. Reads candidates, runs a per-tech usage profiler + a git-log-since-last-run helper, judges each entry into a tier, renders the report, commits state + report, opens a GitHub Issue per high-relevance item.
- **Scope — per-project.** The skill is invoked against one project at a time; it derives that project's stack, watches only those changelogs, and writes state + reports back into that project. No global/cross-project view in v1.
- **Stack source — manifests + overrides.** Auto-parse the project's manifest files (package.json, requirements.txt / pyproject.toml, go.mod, Cargo.toml, Gemfile, etc.) for the baseline list, plus a manual override file to add non-dep technologies (Pi, Vercel, an external API) or remove transitive deps that aren't worth tracking.
- **Changelog source — curated map + fallback.** A curated source map ships inside the skill: each known technology maps to its real changelog source descriptor (e.g. MongoDB → changelog blog/RSS, LangChain → GitHub Releases, Pi → GitHub Releases, Vercel → changelog feed). Unknown technologies fall back to GitHub Releases (repo slug resolved from package name) then npm / PyPI registry version history. This gives high signal for the techs the user cares about most while still covering new/unknown deps.
- **State — in-repo, committed.** A `state.json` holds `{ tech: { lastSeenVersion, lastRun } }` plus a global `lastRun`. It's committed (travels with the repo; reproducible across machines/CI/teammates). Run scratch (candidates) is gitignored.
- **Relevance model — usage profile + git-diff.** The agent builds a compact "how each tech is used here" profile (from manifests + targeted grep of the codebase for each tech's APIs), then judges each new changelog entry against that profile *and* the project's git log since `lastRun`. Relevance is "does this entry touch APIs this project uses, while you've been working in related areas" — the richest signal.
- **Recommendation depth — flag + upgrade plan.** Per relevant entry: changelog summary, "why it matters here", the specific version to bump to, the manifest line to change, and breaking-change/migration notes extracted from the changelog. Proposed as a plan in the report — **not applied**. No autonomous manifest edits, branches, or test runs.
- **Report target — committed markdown + GitHub Issue for high-relevance.** The canonical artifact is a timestamped markdown report committed in the project (`reports/<YYYY-Www>.md`). Additionally, a GitHub Issue is opened per entry the skill rates high-relevance (when the repo is on GitHub + `gh` authed), so the actionable stuff is tracked where work happens.
- **Trigger — agent-agnostic, headless.** The skill defines one contract ("run me headless against a project"); each harness wraps it thinly. Confirmed headless modes: Pi (`pi -p "/skill:upgrade-advisor"`), Claude Code (`claude -p "..." --dangerously-skip-permissions`, sandbox recommended), Codex (`codex exec --full-auto "..."`), Cursor (Cursor Automation, cron trigger, cloud sandbox → PR), OpenCode (headless run). A reusable GitHub Actions workflow covers CI-based runs (works when the machine is off). System cron calling the headless command is the default local trigger.
- **Error handling — run never fails wholesale.** A tech's source unreachable → `⚠ source fetch failed` in that tech's report section; other techs still advised. Unknown tech with no source-map entry and no resolvable GitHub repo → `⚠ no changelog source`, skipped. Not a GitHub repo / `gh` not authed → skip the Issue step, still write the report. No git changes since last run → relevance still runs (git-diff contributes zero signal). Per-source and per-item failures are isolated; the pipeline stores and surfaces per-tech errors.
- **Idempotency.** Phase 1 only re-fetches entries newer than `lastSeenVersion`; it never re-reports. `lastRun` (which drives the git-diff window) is updated only on a successful Phase 2 commit. A failed week can be retried safely.
- **Source map maintainability.** The curated source map is a single editable file with a reference doc explaining how to add/edit entries, so sources can be fixed without touching script logic.

## Testing Decisions

- **Test external behavior, not implementation details.** The highest-value seam is the scripted Phase 1 collector, which is deterministic and LLM-free.
- **`collect.mjs` (Phase 1)** — tested as a pure function: manifests + state + source-map → candidates scratch + bumped state. Fixture projects with known manifests and a fake/recorded changelog source. This is the primary deterministic seam and gets the most coverage. Re-running with the same state must produce zero new candidates (idempotency proof).
- **`usage-profile.mjs`** — tested against a fixture codebase + a tech name → expected usage summary. Deterministic, no network.
- **`report.mjs`** — snapshot-tested: given a fixed set of judged entries → expected markdown. Insulates the report format from drift.
- **`git-since-last-run.sh`** — tested against a fixture git repo with known commit timestamps → expected commit window.
- **LLM relevance judgment** — *not* unit-tested against the model. Validated via a golden report: a fixture project + fixture candidates produce a reference report; a run's output is compared for structural/coverage parity (which entries surfaced, tier sanity), not exact text. This is the same "judge quality outside the deterministic CI loop" stance as last30days' search-quality eval.
- **Error handling** — fixture tests assert a broken source for one tech does not abort the run and is reported in-place; other techs still produce candidates.
- **Existing seams preferred.** As a greenfield skill there are no existing seams to reuse; the seams above are proposed at the highest useful point (the scripted phase boundaries), keeping the total seam count minimal.

## Out of Scope

- **Community-brain enrichment (v2).** last30days-style engagement-scored multi-source signal (Reddit, HN, YouTube, web search, Octocode adoption/breaking-issue counts) layered onto each changelog entry. Tracked as a future phase; not in this spec.
- **Auto-applying upgrades.** No bumping manifests, opening upgrade branches, or running tests automatically. The skill proposes plans; the human applies.
- **Cross-project / global stack view.** v1 is per-project only.
- **Email delivery.** The report is committed markdown (+ GitHub Issues); not emailed.
- **Non-GitHub issue trackers.** High-relevance items become GitHub Issues only (when available); no Linear/Jira/etc. integration.
- **Dedicated CVE/security advisory feeds.** Changelogs usually carry security notes; a dedicated advisory feed is a later add.
- **A managed/hosted service.** This is a local skill, not a SaaS.

## Further Notes

- **v2 direction (community brain).** Inspired by `last30days` (mvanhorn/last30days-skill): a scripted enrichment phase that, per changelog entry, runs concurrent multi-source retrieval (one pluggable module per source), fetches **real engagement data** (upvotes, points, views, adoption/issue counts — never AI estimates), then normalizes → date-filters → scores (relevance × engagement) → dedupes. Phase 2 judgment then weighs three inputs: usage profile, git-diff, community-signal score. The report gains a community block with citations + engagement numbers. A strict output contract (mandatory badge, no invented metrics, cite-or-die) is added to `SKILL.md`, borrowing last30days' LAWS discipline. Proposed v2 sources: Reddit (real-world pain, migration reports), Hacker News (broader sentiment), YouTube (developer reviews), web search (migration guides/analysis), Octocode (code-grounded adoption + breaking-change issue counts — the distinctive "is it actually safe" signal). Final v2 source set decided at v2 build time.
- **Agent-agnostic validation.** Headless modes for all five target harnesses were research-validated (Pi `pi -p`, Claude Code `claude -p --dangerously-skip-permissions`, Codex `codex exec --full-auto`, Cursor Automations, OpenCode headless) before this spec was written.
- **Source-map curation.** The initial curated map should cover the technologies the user actually works with (MongoDB, LangChain, Pi, Vercel, Next.js, and the rest of their stack) on day one; the fallback covers everything else until curated.
