# 01 — Skill scaffold + run contract

**What to build:** a runnable, harness-agnostic skill skeleton that an agent can invoke headless and that produces an empty report end-to-end. `SKILL.md` defines the run contract (the procedure the agent follows, the strict output shape, the law: no invented metrics, cite-or-die), the directory layout (scripts/ + references/), and a stub Phase 1 + Phase 2 that resolves to an empty candidates list and writes an empty `reports/<week>.md`. Invoking `/skill:upgrade-advisor` against a project runs without error and emits the empty report. This is the vertical spine every later ticket plugs into.

**Blocked by:** None — can start immediately.

**Status:** ready-for-agent

- [ ] `SKILL.md` exists with valid Agent Skills frontmatter (name, description) and the run contract (Phase 1 → Phase 2 flow, output laws).
- [ ] Directory structure (`scripts/`, `references/`) exists.
- [ ] Stub collect script runs against a project and writes an empty candidates scratch file.
- [ ] Stub report step writes a `reports/<YYYY-Www>.md` file into the project's `.upgrade-advisor/`.
- [ ] Skill is loadable from a standard skills directory (invocable as `/skill:upgrade-advisor`).
- [ ] End-to-end: a headless invocation against a fixture project produces the empty report with no error.
