# 02 — Config file (opt-in auto-commit)

**What to build:** a `.upgrade-advisor/config.yml` reader so the agent can check `autoCommit` before git-committing in step 6c. Default `false` when the file is missing (safe — no unattended commits). A minimal line-based YAML parser (same controlled-shape approach as `sources.yaml` and `overrides.yml`) reads just `autoCommit: true|false`. The agent reads this in step 6c; if false, it writes state.json + the report but skips `git add`/`git commit`.

**Blocked by:** None — can start immediately.

**Status:** ready-for-agent

- [ ] `scripts/lib/config.mjs` reads `.upgrade-advisor/config.yml` → `{ autoCommit: boolean }`.
- [ ] Missing config file → `{ autoCommit: false }` (safe default).
- [ ] Malformed config file → `{ autoCommit: false }` (resilient, no crash).
- [ ] `SKILL.md` step 6c references the config check (wired in ticket 01).
- [ ] Tested: present-true, present-false, missing, malformed → expected values.
