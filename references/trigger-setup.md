# Trigger Setup

The skill is **trigger-agnostic**: it defines one contract ("run me headless against a project") and each harness wraps it thinly. The trigger (system cron, GitHub Actions, or Cursor Automation) is a separate layer. Pick the one that fits your setup.

## What the trigger runs

Every trigger ultimately sends one prompt to an agent headless:

```
/skill:upgrade-advisor <project-path>
```

The agent then follows the SKILL.md run contract: `collect.mjs` → judge → `report.mjs` → `open-issues.mjs` → `bumpLastRun` → commit. The scripts do the deterministic work; the agent does the LLM relevance judgment.

---

## 1. Pi (default local trigger)

```bash
# crontab -e  — every Monday 09:00
0 9 * * 1 cd /path/to/project && /full/path/to/pi -p "/skill:upgrade-advisor ." >> /tmp/upgrade-advisor.log 2>&1
```

Or use the `pi-cron` extension if installed (stores jobs in `~/.pi/agent/pi-cron.tab`).

## 2. Claude Code

```bash
# crontab -e  — every Monday 09:00
0 9 * * 1 cd /path/to/project && /full/path/to/claude -p "/skill:upgrade-advisor ." --dangerously-skip-permissions >> /tmp/upgrade-advisor.log 2>&1
```

Sandboxing (Docker/VM) is recommended for unattended `--dangerously-skip-permissions` runs.

## 3. Codex CLI

```bash
# crontab -e  — every Monday 09:00
0 9 * * 1 cd /path/to/project && codex exec --full-auto "/skill:upgrade-advisor ." >> /tmp/upgrade-advisor.log 2>&1
```

`codex exec --full-auto` has built-in kernel-level sandboxing (Landlock/Seatbelt). Reads `AGENTS.md` automatically.

## 4. Cursor Automations (cloud)

Configure in Cursor Hub → Settings → Automations:

- **Trigger:** Cron expression (`0 9 * * 1` for weekly Monday 09:00)
- **Task:** `/skill:upgrade-advisor .`
- **Sandbox:** Cloud VM (runs even when your machine is off)
- **Output:** Opens a PR with the report + state changes

Also supports GitHub-event triggers (PR, commit) and webhooks.

## 5. OpenCode

```bash
# crontab -e  — every Monday 09:00
0 9 * * 1 cd /path/to/project && opencode run "/skill:upgrade-advisor ." >> /tmp/upgrade-advisor.log 2>&1
```

(Use OpenCode's headless `run` mode; consult its docs for the exact flag.)

---

## GitHub Actions (works when your machine is off)

A reusable scheduled workflow lives at `.github/workflows/upgrade-advisor.yml` in the project. It runs weekly, invokes the skill headlessly, and commits the report + state.

Required repo secret:

- `MODEL_API_KEY` — an API key for the model the agent uses (Anthropic, OpenAI, etc., depending on the harness invoked).

Copy the workflow from the skill's `references/github-action.yml` into your project's `.github/workflows/` and adjust the `AGENT_CMD` and cron expression to taste.

### Manual dispatch

The workflow also supports `workflow_dispatch` so you can run it on demand from the Actions tab (useful for first-run seeding or testing).

---

## First run (seeding)

The first run for each technology **seeds** state to the latest version and surfaces zero candidates (the skill reports *updates*, not full history). Trigger it once manually to seed before relying on the weekly schedule:

```bash
cd /path/to/project && pi -p "/skill:upgrade-advisor ."
```

Subsequent scheduled runs show true deltas.
