// renderReport(projectPath, judgedEntries, errors) → writes reports/<YYYY-Www>.md
//
// judgedEntries: [{ tech, version, date, notes, url, tier, why, upgradePlan }]
//   tier: "high" | "medium" | "low" | "skipped"
//   upgradePlan: { from, to, manifestLine, breaking } | null  (high/medium only)
// errors: { tech: "source fetch failed" | "no changelog source" | undefined }
//
// Output laws (cite-or-die): every version/date/url comes from the judged
// entry (which came from a fetched source). The renderer never invents metrics.
// Grouped: High → Medium → Low → Skipped/⚠. Returns the report path.

import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { isoWeek } from "./week.mjs";

export async function renderReport(projectPath, judgedEntries, errors = {}) {
  const week = isoWeek();
  const reportDir = join(projectPath, ".upgrade-advisor", "reports");
  const reportPath = join(reportDir, `${week}.md`);
  await mkdir(reportDir, { recursive: true });

  const byTier = groupByTier(judgedEntries);
  const errorEntries = Object.entries(errors).filter(([, v]) => v);

  const body = [
    `# Upgrade Advisor — ${week}`,
    "",
    ...(byTier.high.length === 0 && byTier.medium.length === 0 && byTier.low.length === 0 && errorEntries.length === 0 && byTier.skipped.length === 0
      ? ["No new updates this week.", ""]
      : renderSections(byTier, errorEntries)),
  ].join("\n");

  await writeFile(reportPath, body);
  return reportPath;
}

function groupByTier(entries) {
  const high = entries.filter((e) => e.tier === "high");
  const medium = entries.filter((e) => e.tier === "medium");
  const low = entries.filter((e) => e.tier === "low");
  const skipped = entries.filter((e) => e.tier === "skipped");
  return { high, medium, low, skipped };
}

function renderSections({ high, medium, low, skipped }, errorEntries) {
  const lines = [];
  if (high.length > 0) {
    lines.push("## High relevance", "");
    lines.push(...renderTier(high, true));
    lines.push("");
  }
  if (medium.length > 0) {
    lines.push("## Medium relevance", "");
    lines.push(...renderTier(medium, true));
    lines.push("");
  }
  if (low.length > 0) {
    lines.push("## Low relevance", "");
    lines.push(...renderTier(low, false));
    lines.push("");
  }
  if (skipped.length > 0 || errorEntries.length > 0) {
    lines.push("## ⚠ Skipped / not relevant", "");
    for (const e of skipped) {
      lines.push(`- **${e.tech}** ${e.version} (${e.date}) — skipped, not relevant to your usage. [source](${e.url})`);
    }
    for (const [tech, err] of errorEntries) {
      lines.push(`- **${tech}**: ⚠ ${err}`);
    }
    lines.push("");
  }
  return lines;
}

function renderTier(entries, withPlan) {
  const byTech = new Map();
  for (const e of entries) {
    if (!byTech.has(e.tech)) byTech.set(e.tech, []);
    byTech.get(e.tech).push(e);
  }
  const lines = [];
  for (const [tech, items] of byTech) {
    lines.push(`### ${tech}`, "");
    for (const e of items) {
      lines.push(`- **${e.version}** (${e.date}) — ${e.notes} [source](${e.url})`);
      if (withPlan) {
        if (e.why) lines.push(`  - Why it matters here: ${e.why}`);
        if (e.upgradePlan) {
          lines.push(`  - Upgrade plan: \`${e.upgradePlan.from}\` → \`${e.upgradePlan.to}\` in \`${e.upgradePlan.manifestLine}\``);
          if (e.upgradePlan.breaking) {
            lines.push(`  - Breaking / migration: ${e.upgradePlan.breaking}`);
          }
        }
      }
    }
    lines.push("");
  }
  return lines;
}
