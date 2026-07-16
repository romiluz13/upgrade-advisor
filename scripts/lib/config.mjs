// loadConfig(projectPath) → { autoCommit: boolean }.
// Reads .upgrade-advisor/config.yml. Missing or malformed → { autoCommit: false }
// (safe default — no unattended commits to the user's repo). Minimal line-based
// parser for this single-key shape; not a general YAML parser.

import { readFile } from "node:fs/promises";
import { join } from "node:path";

export async function loadConfig(projectPath) {
  let raw;
  try {
    raw = await readFile(join(projectPath, ".upgrade-advisor", "config.yml"), "utf8");
  } catch {
    return { autoCommit: false };
  }
  for (const line of raw.split(/\r?\n/)) {
    const m = line.match(/^\s*autoCommit\s*:\s*(\S+)\s*$/);
    if (m) {
      return { autoCommit: m[1].toLowerCase() === "true" };
    }
  }
  return { autoCommit: false };
}
