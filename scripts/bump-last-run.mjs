#!/usr/bin/env node
// Phase 2 — bump-last-run (ticket 01).
// Thin CLI wrapper over bumpLastRun. Replaces the `node -e` one-liner in the
// SKILL.md contract that broke when the project path contained spaces.
//
// Usage: node scripts/bump-last-run.mjs <project-path>
// Sets state.lastRun to now (ISO), preserves tech entries. Called only after
// a successful Phase 2 commit (idempotency: lastRun marks the next run's
// git-diff boundary).

import { bumpLastRun } from "./lib/state.mjs";

const projectPath = process.argv[2];
if (!projectPath) {
  console.error("Usage: node scripts/bump-last-run.mjs <project-path>");
  process.exit(2);
}

await bumpLastRun(projectPath, new Date().toISOString());
console.log(`lastRun bumped to ${new Date().toISOString()}`);
