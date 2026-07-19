# Upgrade Advisor

<p align="center">
  <img src="assets/hero-v2.png" alt="Upgrade Advisor — one release finding the one code surface it fits" width="720" />
</p>

Weekly, per-project changelog surveillance → upgrade recommendations that actually understand your code. **Tracks your dependencies AND your skills.**

[![tests](https://img.shields.io/badge/tests-99%20green-brightgreen)](#)
[![license](https://img.shields.io/badge/license-MIT-blue)](LICENSE)
[![status](https://img.shields.io/badge/status-stable-brightgreen)](#)

The pain: you depend on dozens of libraries — and now AI agent skills too — each shipping releases you never read. `dependabot` opens PRs you blindly merge. `npx skills update` says "18 updates available" with no context. Releases pile up, go stale, and a breaking change slips in mid-session.

Upgrade Advisor surfaces **new** changelog entries for the technologies your project depends on AND the AI agent skills you have installed, judges each against how your project *actually uses* that tech and what *you* changed recently, and writes a readable report with a ready-to-execute upgrade plan per relevant item. Opens a GitHub Issue for high-relevance upgrades. Runs on a weekly schedule. No email noise.

**The difference:** this isn't a changelog RSS feed. It reads your code, cites your real files, and judges whether a release matters to *you*. And it's the only tool that tracks your AI agent skills — the 176K-star [`npx skills`](https://github.com/mattpocock/skills) ecosystem — for updates, so you know when a skill you rely on changed.

---

## What that looks like

A real report, from a real project (the [HypeRadar](https://github.com/romiluz13/hyperadar) web app, which uses the `mongodb` Node driver):

> ### mongodb
>
> - **v7.5.0** (2026-07-07) — The MongoDB Node.js team is pleased to announce version 7.5.0 of the `mongodb` package! [source](https://github.com/mongodb/node-mongodb-native/releases/tag/v7.5.0)
>   - **Why it matters here:** Heavy MongoDB usage — 14 files, 29 matches: MongoClient singleton + Db/ClientSession/ObjectId/Document (`lib/mongo.ts:1,11,22,36`; `lib/reactionPersistence.ts:1`; `lib/publication.ts:1`). Active MongoDB git work: `e00c467 'feat(t8): agent brain — episodic memory with MongoDB Vector Search'`, `125ad09 'feat(t1): wire foundation — MongoDB'`. The v7.5.0 release promotes Queryable Encryption string queries to GA and fixes `MongoClient.close()` to close in-use connections across all servers. **Neither changed API is a direct hit:** no Queryable Encryption usage in the codebase, and no `client.close()` call appears in the usage profile (the MongoClient singleton stays open for app lifetime). Review-worthy for the MongoClient lifecycle behavior change but not urgent.
>   - **Upgrade plan:** `v7.4.0` → `v7.5.0` in `package.json:16 ("mongodb": "^6.12.0")`
>   - **Breaking / migration:** Queryable Encryption API rename: `TextOpts` → `StringOpts`, `TextPreview` → `String`; `prefixPreview`/`suffixPreview`/`substringPreview` deprecated (no impact unless you adopt QE). `MongoClient.close()` now interrupts in-flight operations on all servers (behavior change / bug fix — only affects you if you call `close()`).

That's **senior-engineer judgment**, not keyword matching. The agent read the release notes, cross-referenced the changed APIs against the actual usage profile, correctly downgraded from HIGH to MEDIUM after verifying neither changed API is a direct hit, and cited the real files + git commits as evidence. Cite-or-die: every claim sourced.

---

## How it works

```mermaid
flowchart TD
    A[collect.mjs] --> B[derive stack<br/>6 manifest types + overrides + monorepo]
    A --> S[read skills-lock.json<br/>npx skills source repos]
    A --> C[fetch new changelog<br/>GitHub Releases / npm / PyPI]
    A --> D[profile usage<br/>grep your code for each tech]
    A --> E[read git log<br/>since last run]
    B --> F[agent judges<br/>each candidate → high/med/low/skipped]
    S --> F
    C --> F
    D --> F
    E --> F
    F --> G[report.mjs<br/>renders tiered markdown report]
    G --> H[open-issues.mjs<br/>one GitHub Issue per high-relevance upgrade]
    G --> I[stdout summary<br/>Verdict: ACTION NEEDED / No action]
    G --> J[bump-last-run<br/>update state — idempotent]
```

Two phases: **Collect** (scripted, deterministic, no LLM) feeds **Advise** (agent-driven judgment). The scripts do the reproducible work; the agent does the relevance judgment that requires understanding your code. The stdout summary prints the verdict to your cron log — one glance tells you whether action is needed:

```
Upgrade Advisor — 2026-W29

Verdict: ACTION NEEDED (1 HIGH upgrade)

HIGH:
- pi v0.80.10 — Kimi thinking hits in docs/providers.md

1 HIGH · 0 MEDIUM · 5 LOW · 4 skipped
Report: .upgrade-advisor/reports/2026-W29.md
```

---

## 🧠 Skill surveillance (the thing no one else does)

If you use [`npx skills`](https://github.com/antfu/skills-cli) to install AI agent skills (from [mattpocock/skills](https://github.com/mattpocock/skills), [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills), etc.), Upgrade Advisor reads your `~/skills-lock.json` and tracks the source repos for releases — automatically, no config needed.

**Why this matters:** `npx skills update` is blind. It says "18 updates available" without telling you what changed, whether it's breaking, or whether it affects a skill you actually use. Upgrade Advisor reads the release notes, cross-references the skills you have installed, and judges:

> ### mattpocock/skills
>
> - **v1.1.0** (2026-07-08) — grill-with-docs: changed interview flow. tdd: minor fix. [source](https://github.com/mattpocock/skills/releases/tag/v1.1.0)
>   - **Why it matters here:** You have `grill-with-docs` installed (used for stress-testing plans). Breaking change to its interview flow.
>   - **Upgrade plan:** `npx skills update grill-with-docs`
>   - **Breaking / migration:** grill-with-docs interview flow changed — review before updating.

`npx skills update` tells you *that* there's an update. Upgrade Advisor tells you *what changed, whether it's breaking, and whether it affects you*. Turn off with `trackSkills: false` in config.yml.

---

## ✨ Capability pillars

- 🎯 **Contextual judgment** — cites your real files + commits, correctly downgrades when a release's changed APIs aren't used. Not keyword matching.
- 🧠 **Skill surveillance** — tracks your AI agent skills (the `npx skills` ecosystem) for updates, not just dependencies. The only tool that does this.
- 🔌 **Agent-agnostic** — runs in [Pi](https://github.com/earendil-works/pi-coding-agent), Claude Code, Codex, Cursor, and OpenCode. One skill, any harness.
- 🛡️ **Cite-or-die** — every version, date, and file citation comes from a fetched source. No invented metrics. The committed report is the truth.
- 🔄 **Idempotent + resilient** — first run seeds the baseline (no history dump); subsequent runs show true deltas. A broken source is reported in-place; other techs still advised. Run never fails wholesale.

**Supported manifests:** `package.json` (npm), `requirements.txt` + `pyproject.toml` (Python), `go.mod` (Go), `Cargo.toml` (Rust), `Gemfile` (Ruby). Monorepo-aware — recursively discovers manifests across subprojects, one combined report. Skills via `~/skills-lock.json` (the `npx skills` CLI).

---

## 🚀 Quickstart

**Install the skill** (one-time, any agent that supports the [Agent Skills](https://agentskills.io) standard):

```bash
git clone https://github.com/romiluz13/upgrade-advisor.git
ln -s "$(pwd)/upgrade-advisor" ~/.agents/skills/upgrade-advisor
```

**Set up a project** (from inside the project, one command):

```bash
node ~/.agents/skills/upgrade-advisor/scripts/init.mjs .
```

`init` creates `.upgrade-advisor/`, writes a starter `overrides.yml` (common noise removed: `@types/*`, `eslint`, `prettier`), writes a `config.yml` (`autoCommit: false`), runs the first collection (seeds state), and prints the cron line to paste.

**Run the skill:**

```bash
pi -p "/skill:upgrade-advisor ."
```

Read the report:

```bash
cat .upgrade-advisor/reports/*.md
```

The first run **seeds** — records the latest version of each tech as your baseline and surfaces zero candidates (you'll see a 🌱 banner explaining this). Check back next week for real deltas.

---

## 📊 Before / after

Real data from testing on HypeRadar, before and after the v1.1 filtering + judgment pipeline:

| | Before (raw) | After (v1.1) |
| --- | --- | --- |
| **Candidates** | 4,119 | 8 |
| **mongodb notes** | empty (`— [source]`) | rich GitHub release notes |
| **next.js stable releases** | 0 (canary tag suppressed them) | 1 (correctly surfaced) |
| **dev/canary/rc builds** | included (noise) | filtered out |
| **judgment** | — | 4 tiers, every claim sourced to a file or commit |

The skill reports *updates*, not history — and it reports *relevant* updates, not every release.

---

## 🔧 Configuration

**`.upgrade-advisor/overrides.yml`** — add technologies not in manifests, or remove noise:

```yaml
add:
  - pi
  - vercel
remove:
  - @types/node
  - eslint
```

**`.upgrade-advisor/config.yml`** — opt in to auto-commit + control skill tracking:

```yaml
autoCommit: true     # default false — the agent commits state.json + the report to your repo
trackSkills: true    # default true — track npx skills source repos (set false to disable)
```

**`sources.yaml`** (in the skill) — the curated tech → changelog source map. Add a tech whose canonical changelog isn't GitHub Releases or npm/PyPI. See [`references/source-map.md`](references/source-map.md).

---

## 🔌 Weekly schedule

Paste into `crontab -e` (every Monday 09:00):

```bash
0 9 * * 1 cd /path/to/project && /full/path/to/pi -p "/skill:upgrade-advisor ." >> /tmp/upgrade-advisor.log 2>&1
```

> **Tip:** set `GITHUB_TOKEN` in your environment to raise the GitHub API rate limit from 60 to 5,000 req/hour.

Other harnesses (Claude Code, Codex, Cursor Automations, OpenCode) and a reusable GitHub Actions workflow are in [`references/trigger-setup.md`](references/trigger-setup.md).

---

## Status

**Stable.** 99 tests, all green. Zero dependencies (built-in `node:test`). Battle-tested on a real monorepo (HypeRadar) — 4 real-world bugs found and fixed during testing. Dogfooded on Pi itself (v0.80.10) — 2 more bugs found and fixed.

## License

[MIT](LICENSE) © 2026 Rom Iluz
