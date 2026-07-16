# 04 — `upgrade-advisor init` one-command bootstrap

**What to build:** a new CLI script `scripts/init.mjs` that fully bootstraps a project in one command. It creates `.upgrade-advisor/` (+ `reports/`), writes a starter `overrides.yml` pre-filled with common noise to remove (`@types/node`, `@types/react`, `@types/react-dom`, `eslint`, `prettier` under `remove:`), writes a starter `config.yml` (`autoCommit: false`), runs the first collection (seeds state), and prints: the seeding-complete message, the report path, and the cron line to paste (auto-detects `pi` via `which pi`, falls back to a placeholder). Idempotent: running it on an already-set-up project won't clobber an existing `overrides.yml` or `state.json` (it skips those files with a note). Exits 0.

**Blocked by:** 02 — Config file (init writes a starter config.yml); 03 — First-run banner (init triggers a seed run, which should show the banner).

**Status:** ready-for-agent

- [ ] `scripts/init.mjs` creates `.upgrade-advisor/` + `reports/` in the target project.
- [ ] Writes a starter `overrides.yml` with the common noise entries under `remove:`.
- [ ] Writes a starter `config.yml` with `autoCommit: false`.
- [ ] Runs the first collection (seeds state) — reuses `runCollect`.
- [ ] Prints the seeding-complete message + report path + the cron line (auto-detected `pi` path).
- [ ] Idempotent: skips clobbering an existing `overrides.yml` or `state.json` (prints a note).
- [ ] Tested against a temp dir: expected files created, state seeded, output contains the cron line.
- [ ] Idempotency test: running twice doesn't clobber the user's edits to overrides.yml.
