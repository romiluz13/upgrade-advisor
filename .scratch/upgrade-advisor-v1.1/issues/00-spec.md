# Upgrade Advisor v1.1 — "A-Class" Spec (parent)

Status: ready-for-agent

## Problem Statement

Upgrade Advisor v1 works — real-world testing on hyperadar proved the contextual changelog judgment delivers senior-engineer-quality recommendations. But a retrospective across four dimensions surfaced gaps that keep it from feeling like an A-class product:

1. **Install friction (C+):** No README, no install script, no `init` command. A first-time user must manually `git clone`, symlink to `~/.agents/skills/`, discover they need an `overrides.yml`, and hand-write a crontab entry. The first run seeds silently and says "no new updates," making the user think it's broken.
2. **Prompt-engineering bugs (B+):** The SKILL.md run contract has a meaningless `$0` reference, a shell-injection bug when the project path contains spaces, a missing command for writing judged entries, and no explicit empty-candidates path. These worked in testing only because the model improvised around them.
3. **Runtime edge cases (B+):** Monorepos are untested. Private GitHub repos 404 with a generic error. GitHub API rate-limiting (60 req/hour without a token) has no retry. The `vercel` source-map entry is misleading (maps to an unimplemented fetcher type).
4. **Value gap (A-):** npm/PyPI techs (react, typescript) show empty `— [source]` bullets because the registries carry no changelog text, even when the package has a GitHub repo with rich release notes.

## Solution

A v1.1 patch that raises all four dimensions to A-grade, without changing the proven core (two-phase architecture, cite-or-die laws, tier criteria, per-project state, agent-agnostic triggers). Five decisions were locked in brainstorming:

1. **Auto-commit is opt-in via config.** A `.upgrade-advisor/config.yml` (`autoCommit: false` by default) gates step 6c. The agent writes state.json + the report regardless; it only `git commit`s when the user opts in. Safest default — no unattended commits to the user's repo.
2. **`upgrade-advisor init` — one-command full bootstrap.** Creates `.upgrade-advisor/`, writes a starter `overrides.yml` (pre-filled with common noise to remove) + `config.yml`, runs the first collection to seed state, and prints the seeding-complete message + the cron line to paste. One command, fully bootstrapped.
3. **Monorepo = root run derives the stack from ALL manifests recursively.** One report covering the whole monorepo. Simplest invocation, accurate enough at v1.1.
4. **Prefer GitHub releases for notes.** The resolver, for any npm package, fetches the package's npm registry metadata to find `repository.url` → `owner/repo`. If a GitHub repo exists, it tries GitHub Releases first (rich notes); falls back to npm registry only if no repo or GitHub 404s. Fills the empty bullets.
5. **Clear first-run banner.** On a seeding run (no prior `lastSeenVersion`), the report opens with a 🌱 banner explaining the baseline was seeded and to check back next week.

Plus: the three contract bugs fixed, private-repo error hints, rate-limit retry+backoff, the `vercel` source-map fix, and a real README.

## User Stories

1. As a first-time user, I want to install the skill with one command (`upgrade-advisor init`), so that I don't have to manually create directories and config files.
2. As a first-time user, I want `init` to pre-fill an `overrides.yml` with common noise to remove, so that my report isn't cluttered with `@types/*` and `eslint` entries out of the box.
3. As a first-time user, I want `init` to run the first collection and seed state, so that I'm bootstrapped in one step.
4. As a first-time user, I want `init` to print the cron line to paste (with my `pi` path auto-detected), so that setting up the weekly schedule is copy-paste.
5. As a first-time user, I want to read a README that explains what the skill does and how to set it up, so that I can get started without reading the source.
6. As a first-time user, I want the first run's report to open with a banner explaining "baseline seeded — check back next week," so that I don't think the skill is broken when it says "no new updates."
7. As a user, I want auto-commit to be opt-in via `config.yml`, so that the agent doesn't commit to my repo every week unless I say so.
8. As a user, I want the agent to still write state.json + the report even when auto-commit is off, so that the run produces its artifacts regardless.
9. As a monorepo user, I want to run the skill against the repo root and have it derive the stack from all manifests in subdirectories, so that one report covers my whole monorepo.
10. As a user, I want npm/PyPI techs that have a GitHub repo to surface rich release notes, so that the report bullets aren't empty `— [source]` lines.
11. As a user, I want the GitHub-releases fetcher to retry on 403/429 with backoff, so that transient rate-limiting doesn't blank a tech's section.
12. As a user, I want a 404 on a private GitHub repo to hint "set GITHUB_TOKEN," so that I know how to fix it rather than seeing a generic "source fetch failed."
13. As a user, I want the `vercel` source-map entry removed (or honest), so that I'm not misled into thinking the platform changelog is being fetched when it isn't.
14. As a user, I want the SKILL.md run contract to have correct, working commands (no `$0` pseudo-code, no spaces-in-path injection, an explicit judged-entries write command), so that a weaker model or a different harness can follow it without improvising.
15. As a user, I want an explicit empty-candidates path in the run contract, so that the agent doesn't fumble when there's nothing to judge.

## Implementation Decisions

- **`scripts/init.mjs` — one-command bootstrap.** Creates `.upgrade-advisor/` (+ `reports/`), writes a starter `overrides.yml` (pre-filled: `@types/node`, `@types/react`, `@types/react-dom`, `eslint`, `prettier` under `remove:`), writes a starter `config.yml` (`autoCommit: false`), runs the first collection (seeds state), prints the seeding-complete message + report path + the cron line (auto-detects `pi` via `which pi`, falls back to a placeholder). Exits 0. Pure, deterministic, tested against a temp dir.
- **`scripts/bump-last-run.mjs` — thin CLI wrapper.** `node scripts/bump-last-run.mjs <project>` calls `bumpLastRun(project, new Date().toISOString())`. Replaces the `node -e` one-liner in the contract that broke on spaces in the project path.
- **`.upgrade-advisor/config.yml` — opt-in auto-commit.** `autoCommit: false` (default). The agent reads this in step 6c; if false, writes files but skips `git commit`. A missing config file = `false` (safe default).
- **`resolveStack` recursive walk.** The manifest parsers walk subdirectories recursively (skipping `node_modules`/`.git`/`.upgrade-advisor`/`dist`/`build`) to find manifests, not just the project root. Derives the combined stack across all subprojects. One report for the whole monorepo.
- **Resolver: prefer GitHub releases for notes.** `makeResolver` gains a new step: for a plain package name (not in the curated map, not a `github.com/...` path), it fetches the npm registry metadata for `repository.url` → `owner/repo`. If found, the fallback chain becomes `[github-releases(repo), npm-registry, pypi-registry]` (GitHub first for notes). If no repo URL or GitHub 404s, the existing `[npm-registry, pypi-registry]` chain applies. One extra npm-metadata fetch per tech per run (cheap; the registry caches).
- **GitHub-releases fetcher: retry + private-repo hint.** On 403/429, retry up to 3 times with backoff (2s, 4s, 8s). On 404, the error message includes "if this is a private repo, set GITHUB_TOKEN" when no token is set. The orchestrator passes this through to the report's ⚠ section.
- **First-run banner in the report.** `renderReport` detects a seeding run (a flag passed from the runner: `isSeedRun: true`) and opens with: `🌱 First run — baseline seeded. I've recorded the latest version of each tech as your baseline. No candidates this run (by design — I report updates, not history). Check back next week for real deltas.` The runner sets `isSeedRun` when `state` had no `lastSeenVersion` for any tech before this run.
- **`sources.yaml` `vercel` fix.** Remove the `changelog-url` entry (no fetcher exists; the npm `vercel` package isn't the platform changelog). `vercel` falls through to the npm/PyPI net honestly. A user re-adds it when an RSS fetcher exists.
- **SKILL.md contract fixes.** Replace `$0` with an explicit "use the directory this SKILL.md lives in as `SKILL_DIR`" instruction. Replace the step 6b `node -e` one-liner with `node "$SKILL_DIR/scripts/bump-last-run.mjs" "$PROJECT"`. Add an explicit `cat > "$RUN_DIR/judged-entries.json" <<'EOF' ... EOF` example to step 4 + the empty-candidates path ("if candidates.jsonl is empty, write `[]` and skip to step 5"). Add the first-run banner instruction. Add the config.yml autoCommit check to step 6c.
- **README.md.** The missing front door: what it does, install (`init`), first run, configuring overrides, the weekly cron (one copy-paste line per harness), GitHub Actions option, how to add a tech to `sources.yaml`, the `GITHUB_TOKEN` tip. Short, scannable, links to `references/`.

## Testing Decisions

- **Test external behavior, not implementation details.** New seams:
- **`init.mjs`** — tested as a CLI against a temp dir: creates `.upgrade-advisor/` + `overrides.yml` (with the expected noise entries) + `config.yml` + seeds state (runs collection with a fixture manifest) + prints output containing the cron line. Deterministic.
- **`bump-last-run.mjs`** — thin wrapper; tested via the e2e test (calls it with a path containing spaces, confirms `state.lastRun` updates without error).
- **`resolveStack` recursive walk** — fixture test: a project with `apps/web/package.json` + `integrations/x/pyproject.toml` → stack includes techs from both.
- **GitHub-releases retry** — mock `fetch` that 403s twice then succeeds → fetcher returns entries, not an error.
- **Resolver GitHub-preference** — mock the npm metadata fetch to return a `repository.url`; assert the chain starts with `github-releases`.
- **First-run banner** — render-report test: `isSeedRun: true` + empty judged → banner appears with the seeding message.
- **Config autoCommit** — e2e test: `config.yml` with `autoCommit: false` → agent writes files but the contract's commit step is skipped (test the config-reading helper, not the agent).
- **Existing 67 tests stay green** — no regressions.

## Out of Scope

- RSS/HTML changelog fetchers (for blog-based changelogs like Vercel's) — v2.
- Community-brain enrichment (last30days-style layer) — v2, documented in the v1 spec.
- Per-subdir usage profiles in monorepos (we chose root = all manifests) — v2 if root-level relevance proves noisy.
- Cross-project / global stack view — v2.
- Dedicated CVE/security advisory feeds — v2.
- A managed/hosted service — not a SaaS.

## Further Notes

- **Backward compatibility.** Existing v1 users (state.json + overrides.yml present) keep working. `config.yml` is optional (missing = `autoCommit: false`). `init` is additive — running it on an already-set-up project is idempotent (it won't clobber an existing overrides.yml or state.json).
- **The five locked decisions** are recorded in project memory and this spec; the remaining fixes are obvious-right (no decisions needed).
- **Real-world testing** will re-run on hyperadar/apps/web after v1.1 to confirm the empty-notes fix (react/typescript get GitHub notes), the first-run banner, and the recursive monorepo walk.
