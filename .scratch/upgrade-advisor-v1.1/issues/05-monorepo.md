# 05 — Monorepo support (recursive manifest walk)

**What to build:** `resolveStack` walks subdirectories recursively (skipping `node_modules`/`.git`/`.upgrade-advisor`/`dist`/`build`/`.next`/`vendor`/`.venv`) to find manifests, not just the project root. Derives the combined stack across all subprojects (e.g. `apps/web/package.json` + `integrations/*/pyproject.toml`). One report covers the whole monorepo. The existing per-manifest parsers stay; only the file-discovery becomes recursive.

**Blocked by:** None — can start immediately.

**Status:** ready-for-agent

- [ ] `resolveStack` finds manifests in subdirectories (recursive walk, skip-dirs honored).
- [ ] A monorepo fixture (`apps/web/package.json` + `integrations/x/pyproject.toml`) → stack includes techs from both.
- [ ] A flat project (root manifest only) → unchanged behavior (no regression).
- [ ] Skip-dirs (node_modules, .git, etc.) are not walked.
- [ ] Tested with a monorepo fixture + a flat-project regression test.
