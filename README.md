# Upgrade Advisor

Weekly, per-project changelog surveillance → upgrade recommendations.

Surfaces **new** changelog entries for the technologies your project depends on, judges each against how your project *actually uses* that tech and what *you* changed recently, and writes a readable report with a ready-to-execute upgrade plan per relevant item. Opens a GitHub Issue for high-relevance upgrades. Runs on a weekly schedule. No email noise.

## Install

The skill is a standard [Agent Skills](https://agentskills.io) package. Install it to your skills directory (Pi, Claude Code, Codex, Cursor, OpenCode all support this):

```bash
git clone https://github.com/romiluz13/upgrade-advisor.git
ln -s "$(pwd)/upgrade-advisor" ~/.agents/skills/upgrade-advisor
```

## One-command setup in a project

From inside any project:

```bash
node ~/.agents/skills/upgrade-advisor/scripts/init.mjs .
```

`init` will:

- create `.upgrade-advisor/` (+ `reports/`)
- write a starter `overrides.yml` (common noise removed: `@types/*`, `eslint`, `prettier`)
- write a starter `config.yml` (`autoCommit: false` — the agent won't commit to your repo unless you opt in)
- run the first collection (seeds state — records the latest version of each tech as your baseline)
- print the cron line to paste (auto-detects your `pi` path)

The first run **seeds** — it records the latest version of each tech as your baseline and surfaces zero candidates (the skill reports *updates*, not full history). You'll see a 🌱 banner explaining this. Check back next week for real deltas.

## Running the skill

From inside the project:

```bash
pi -p "/skill:upgrade-advisor ."
```

The agent will: derive the tech stack (manifests + overrides), fetch new changelog entries, profile how your project uses each tech, read your recent git log, judge each entry into high/medium/low/skipped, render the report, and (if on GitHub + `gh` authed) open an Issue per high-relevance upgrade.

Read the report:

```bash
cat .upgrade-advisor/reports/*.md
```

## The weekly cron

Paste into `crontab -e` (every Monday 09:00):

```bash
0 9 * * 1 cd /path/to/project && /full/path/to/pi -p "/skill:upgrade-advisor ." >> /tmp/upgrade-advisor.log 2>&1
```

> **Tip:** set `GITHUB_TOKEN` in your environment to raise the GitHub API rate limit from 60 to 5000 req/hour (important for stacks with many GitHub-releases techs).

Other harnesses (Claude Code, Codex, OpenCode) and GitHub Actions (a reusable workflow at [`references/github-action.yml`](references/github-action.yml)) are documented in [`references/trigger-setup.md`](references/trigger-setup.md).

## Configuring what's tracked

**`.upgrade-advisor/overrides.yml`** — add technologies not in manifests (e.g. `pi`, `vercel`), or remove noise:

```yaml
add:
  - pi
  - vercel
remove:
  - @types/node
  - eslint
```

**`.upgrade-advisor/config.yml`** — opt in to auto-commit:

```yaml
autoCommit: true   # default false — the agent commits state.json + the report to your repo
```

## Adding a technology to the curated source map

If a tech's canonical changelog isn't a GitHub Releases feed or npm/PyPI registry (e.g. a blog changelog), add it to [`sources.yaml`](sources.yaml). See [`references/source-map.md`](references/source-map.md) for the descriptor format and fallback chain.

## How it works

```
collect.mjs  →  derive stack (manifests + overrides)
             →  fetch new changelog entries (GitHub Releases / npm / PyPI)
             →  profile usage (grep your code for each tech's APIs)
             →  read git log since last run
             →  write candidates + profiles + git window

agent judges  →  each candidate → high / medium / low / skipped
                (cites your files + commits, extracts breaking-change notes)

report.mjs   →  renders the tiered markdown report
open-issues  →  one GitHub Issue per high-relevance upgrade
bump-last-run →  update state.lastRun (idempotency)
```

**Cite-or-die:** every version, date, and file citation in the report comes from a fetched source. No invented metrics. The committed report is the canonical artifact.

## License

MIT
