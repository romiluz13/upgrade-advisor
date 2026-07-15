#!/usr/bin/env node
// usage-profile.mjs <project-path> <tech>
//
// Prints a JSON usage profile for one technology: which source files reference
// it + a sample of matching lines. The Phase 2 judgment step consumes this to
// decide whether a changelog entry touches APIs the project actually uses.

import { usageProfile } from "./lib/usage-profile.mjs";

const projectPath = process.argv[2];
const tech = process.argv[3];
if (!projectPath || !tech) {
  console.error("Usage: node scripts/usage-profile.mjs <project-path> <tech>");
  process.exit(2);
}

const profile = await usageProfile(projectPath, tech);
console.log(JSON.stringify(profile, null, 2));
