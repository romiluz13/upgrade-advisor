# 01 — Fix the SKILL.md run contract bugs

**What to build:** fix the three prompt-engineering bugs in the SKILL.md run contract that worked in testing only because the model improvised around them. (1) Replace the meaningless `$0` reference with an explicit "use the directory this SKILL.md lives in as `SKILL_DIR`" instruction. (2) Replace the step 6b `node -e` one-liner (which breaks when the project path contains spaces) with a call to a new thin CLI wrapper `scripts/bump-last-run.mjs "$PROJECT"`. (3) Add an explicit `cat > "$RUN_DIR/judged-entries.json" <<'EOF' ... EOF` example to step 4, plus the empty-candidates path ("if candidates.jsonl is empty, write `[]` to judged-entries.json and skip to step 5"). Also add the first-run banner instruction (the report opens with a 🌱 banner on a seeding run) and the config.yml autoCommit check to step 6c. The `bump-last-run.mjs` wrapper is a thin CLI over the existing `bumpLastRun` function.

**Blocked by:** None — can start immediately.

**Status:** ready-for-agent

- [ ] `SKILL.md` step 1 uses an explicit SKILL_DIR instruction, not `$0`.
- [ ] `scripts/bump-last-run.mjs` exists and calls `bumpLastRun(project, new Date().toISOString())`.
- [ ] `SKILL.md` step 6b calls `node "$SKILL_DIR/scripts/bump-last-run.mjs" "$PROJECT"` (no `node -e` one-liner).
- [ ] `SKILL.md` step 4 shows an explicit judged-entries.json write command + the empty-candidates path.
- [ ] `SKILL.md` includes the first-run banner instruction for the report.
- [ ] `SKILL.md` step 6c checks `config.yml` autoCommit before git-committing.
- [ ] `bump-last-run.mjs` works with a project path containing spaces (e2e test).
