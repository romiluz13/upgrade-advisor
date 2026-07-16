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

export async function renderReport(projectPath, judgedEntries, errors = {}, opts = {}) {
  const { isSeedRun = false } = opts;
  const week = isoWeek();
  const reportDir = join(projectPath, ".upgrade-advisor", "reports");
  const reportPath = join(reportDir, `${week}.md`);
  await mkdir(reportDir, { recursive: true });

  const byTier = groupByTier(judgedEntries);
  const errorEntries = Object.entries(errors).filter(([, v]) => v);

  const hasContent =
    byTier.high.length > 0 ||
    byTier.medium.length > 0 ||
    byTier.low.length > 0 ||
    errorEntries.length > 0 ||
    byTier.skipped.length > 0;

  const header = `# Upgrade Advisor — ${week}`;
  const banner = isSeedRun
    ? [
        "",
        "🌱 **First run — baseline seeded.** I've recorded the latest version of each tech as your baseline. No candidates this run (by design — I report updates, not history). Check back next week for real deltas.",
        "",
      ].join("\n")
    : "";

  const body = hasContent
    ? [header, banner, "", ...renderSections(byTier, errorEntries)].filter((s) => s !== "").join("\n")
    : `${header}${banner}\n\nNo new updates this week.\n`;

  await writeFile(reportPath, body);
  return reportPath;
}

function groupByTier(entries) {
  return {
    high: entries.filter((e) => e.tier === "high"),
    medium: entries.filter((e) => e.tier === "medium"),
    low: entries.filter((e) => e.tier === "low"),
    skipped: entries.filter((e) => e.tier === "skipped"),
  };
}

function renderSections({ high, medium, low, skipped }, errorEntries) {
  const lines = [];
  if (high.length > 0) {
    lines.push("## High relevance", "", ...renderTier(high, true), "");
  }
  if (medium.length > 0) {
    lines.push("## Medium relevance", "", ...renderTier(medium, true), "");
  }
  if (low.length > 0) {
    lines.push("## Low relevance", "", ...renderTier(low, false), "");
  }
  if (skipped.length > 0 || errorEntries.length > 0) {
    lines.push("## ⚠ Skipped / not relevant", "");
    for (const e of skipped) {
      const reason = e.why || "skipped, not relevant to your usage";
      lines.push(
        `- **${e.tech}** ${e.version} (${e.date}) — ${reason} [source](${e.url})`,
      );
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
      lines.push(
        `- **${e.version}** (${e.date}) — ${summarizeNotes(e.notes)} [source](${e.url})`,
      );
      if (withPlan) {
        if (e.why) lines.push(`  - Why it matters here: ${e.why}`);
        if (e.upgradePlan) {
          lines.push(
            `  - Upgrade plan: \`${e.upgradePlan.from}\` → \`${e.upgradePlan.to}\` in \`${e.upgradePlan.manifestLine}\``,
          );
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

// Truncate raw changelog notes to a readable summary for the report line.
// The full notes live at the source URL; the report bullet should be scannable.
// Takes the first meaningful line (skips markdown headers/blank lines), caps ~200 chars.
function summarizeNotes(notes) {
  if (!notes) return "";
  const meaningful = notes
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#") && !l.startsWith("---"));
  const firstLine = meaningful[0];
  if (!firstLine) return "";
  return firstLine.length > 200 ? `${firstLine.slice(0, 200)}…` : firstLine;
}
