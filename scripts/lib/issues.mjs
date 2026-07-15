// openIssues(projectPath, highEntries, { ghRunner }) →
//   { opened: [{ tech, version, url }], skipped: null | "reason" }
//
// Opens one GitHub Issue per high-relevance entry via `gh issue create`,
// body = changelog summary + why-it-matters-here + upgrade plan + source link.
//
// Skips gracefully (no crash, report still lands) when:
//   - the repo has no GitHub remote → "no GitHub remote"
//   - gh is not authed → "gh not authed"
//   - not a git repo → "no GitHub remote"
// Injectable ghRunner so tests don't open real issues.

import { execSync, execFileSync } from "node:child_process";

export async function openIssues(projectPath, highEntries, { ghRunner = defaultGhRunner } = {}) {
  if (highEntries.length === 0) {
    return { opened: [], skipped: null };
  }

  const repo = githubRemote(projectPath);
  if (!repo) {
    return { opened: [], skipped: "no GitHub remote (not a GitHub repo or not a git repo)" };
  }

  const opened = [];
  for (const e of highEntries) {
    const title = `Upgrade ${e.tech} ${e.upgradePlan?.from ?? "?"} → ${e.upgradePlan?.to ?? e.version}`;
    const body = issueBody(e);
    let url;
    try {
      url = await ghRunner(["issue", "create", "--repo", repo, "--title", title, "--body", body]);
    } catch (e2) {
      return { opened, skipped: `gh not authed or unavailable: ${e2.message}` };
    }
    if (url) opened.push({ tech: e.tech, version: e.version, url: url.trim() });
  }
  return { opened, skipped: null };
}

function issueBody(e) {
  const plan = e.upgradePlan;
  const lines = [
    `## ${e.tech} ${e.version} (${e.date})`,
    "",
    e.notes,
    "",
    `Source: ${e.url}`,
    "",
    "### Why it matters here",
    e.why || "_(no usage-profile hit recorded)_",
    "",
    "### Upgrade plan",
  ];
  if (plan) {
    lines.push(`- Bump: \`${plan.from}\` → \`${plan.to}\` in \`${plan.manifestLine}\``);
    if (plan.breaking) lines.push(`- Breaking / migration: ${plan.breaking}`);
  } else {
    lines.push("_(no concrete plan — review the changelog)_");
  }
  return lines.join("\n");
}

// Returns "owner/repo" if the project's origin remote points at GitHub, else null.
function githubRemote(projectPath) {
  let url;
  try {
    url = execSync(`git -C "${projectPath}" remote get-url origin`, {
      encoding: "utf8",
      stdio: ["pipe", "pipe", "pipe"],
    }).trim();
  } catch {
    return null;
  }
  // https://github.com/owner/repo(.git)  or  git@github.com:owner/repo(.git)
  const m = url.match(/github\.com[:/]([^/]+)\/([^/\s]+?)(?:\.git)?$/);
  return m ? `${m[1]}/${m[2]}` : null;
}

function defaultGhRunner(args) {
  // real gh CLI call
  return execFileSync("gh", args, { encoding: "utf8" });
}
