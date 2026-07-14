# 07 — Trigger setup + per-harness wrappers

**What to build:** the trigger layer that makes the skill run weekly, agent-agnostic. A reference doc covers each target harness's headless invocation (Pi `pi -p`, Claude Code `claude -p --dangerously-skip-permissions`, Codex `codex exec --full-auto`, Cursor Automation, OpenCode headless) with concrete cron examples, plus a reusable GitHub Actions scheduled workflow for CI-based runs (works when the machine is off). The skill itself stays trigger-agnostic; this ticket is the thin wrapper + docs. End-to-end: a configured cron entry or GitHub Action runs the skill against a project on a weekly schedule and a report appears.

**Blocked by:** 06 — Issue opening + state commit + resilient error handling.

**Status:** ready-for-agent

- [ ] `references/trigger-setup.md` documents headless invocation for all five harnesses with copy-pasteable commands.
- [ ] System cron examples are provided for the default local-trigger path.
- [ ] A reusable GitHub Actions scheduled workflow file is provided (weekly cron, model API key as repo secret).
- [ ] A Cursor Automation setup is documented (cron trigger, cloud sandbox → PR).
- [ ] A configured trigger runs the skill against a test project and a report is produced unattended.
