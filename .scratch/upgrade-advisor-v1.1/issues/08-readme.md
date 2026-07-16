# 08 — README.md + install/setup polish

**What to build:** the missing front door — a README.md that explains what the skill does and how to set it up, end-to-end. Covers: what it does (one paragraph), install (`upgrade-advisor init`), the first run (seeding banner explanation), configuring `overrides.yml`, the weekly cron (one copy-paste line per harness, with the `GITHUB_TOKEN` tip for higher rate limits), the GitHub Actions option (link to `references/github-action.yml`), how to add a tech to `sources.yaml` (link to `references/source-map.md`), and the `config.yml` autoCommit opt-in. Short, scannable, links to the `references/` docs for depth. This is the ticket that makes the install experience seamless — a user reads the README, runs `init`, pastes the cron line, done.

**Blocked by:** 04 — Init command (README documents it); 02 — Config file (README documents autoCommit).

**Status:** ready-for-agent

- [ ] `README.md` exists at the skill root.
- [ ] Explains what the skill does in one scannable paragraph.
- [ ] Documents `upgrade-advisor init` as the one-command install.
- [ ] Documents the first-run seeding banner (so users expect "no new updates" on run 1).
- [ ] Documents `overrides.yml` + `config.yml` (autoCommit opt-in).
- [ ] Provides one copy-paste cron line per harness (Pi, Claude Code, Codex) + the `GITHUB_TOKEN` tip.
- [ ] Links to `references/trigger-setup.md` + `references/source-map.md` + `references/github-action.yml`.
- [ ] Markdown clean (no lint warnings).
