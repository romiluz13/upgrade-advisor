# 02 — Stack derivation + overrides

**What to build:** the part of Phase 1 that derives a project's tech stack. A script parses the project's manifest files (package.json, requirements.txt / pyproject.toml, go.mod, Cargo.toml, Gemfile, and the rest) into a baseline dependency list, merges in additions/removals from the project's `.upgrade-advisor/overrides.yml`, and outputs the resolved set of technologies to watch. Pure, deterministic, no network. Tested with fixture projects (various manifest types, with and without overrides).

**Blocked by:** 01 — Skill scaffold + run contract.

**Status:** ready-for-agent

- [ ] Script reads each supported manifest type and extracts dependencies.
- [ ] `overrides.yml` additions (technologies not in manifests) are merged in.
- [ ] `overrides.yml` removals drop technologies from the baseline list.
- [ ] Output is a normalized, deduplicated list of technologies to watch.
- [ ] Fixture projects covering each manifest type produce the expected resolved stack.
- [ ] A project with no overrides produces the manifest-derived stack unchanged.
