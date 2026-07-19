// Test seam: renderReport(projectPath, judgedEntries, errors) → writes the
// weekly markdown report. Snapshot-style: fixed judged entries → expected
// markdown structure. The LLM judgment itself is tested via golden report,
// not here (per spec Testing Decisions).
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { renderReport } from "../scripts/lib/render-report.mjs";

const judged = [
	{
		tech: "mongodb",
		version: "7.5.0",
		date: "2026-07-10",
		notes: "Improves connection pooling; new maxPoolSize default",
		url: "https://www.npmjs.com/package/mongodb/v/7.5.0",
		tier: "high",
		why: "Your src/db.js uses MongoClient with default pool settings.",
		upgradePlan: {
			from: "7.4.0",
			to: "7.5.0",
			manifestLine: "package.json: dependencies.mongodb",
			breaking: "maxPoolSize default changed from 100 to 50",
		},
	},
	{
		tech: "mongodb",
		version: "7.4.2",
		date: "2026-06-20",
		notes: "Bug fix for find() projection",
		url: "https://www.npmjs.com/package/mongodb/v/7.4.2",
		tier: "low",
		why: "",
		upgradePlan: null,
	},
	{
		tech: "next",
		version: "15.1.0",
		date: "2026-07-08",
		notes: "New caching API",
		url: "https://github.com/vercel/next.js/releases/tag/v15.1.0",
		tier: "medium",
		why: "You use next in this project but no direct cache API usage found.",
		upgradePlan: {
			from: "15.0.0",
			to: "15.1.0",
			manifestLine: "package.json: dependencies.next",
			breaking: "",
		},
	},
	{
		tech: "eslint",
		version: "9.1.0",
		date: "2026-07-05",
		notes: "New rule config format",
		url: "https://github.com/eslint/eslint/releases/tag/v9.1.0",
		tier: "skipped",
		why: "",
		upgradePlan: null,
	},
];

test("renderReport: writes reports/<YYYY-Www>.md grouped by tier with the badge", async () => {
	const dir = await mkdtemp(join(tmpdir(), "ua-report-"));
	try {
		const path = await renderReport(dir, judged, { mongodb: undefined });
		assert.match(path, /\.upgrade-advisor\/reports\/\d{4}-W\d{2}\.md$/);
		const body = await readFile(path, "utf8");
		assert.match(body, /^# Upgrade Advisor — \d{4}-W\d{2}/m, "badge header");
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
});

test("renderReport: high tier entries include summary, why, upgrade plan, breaking, source", async () => {
	const dir = await mkdtemp(join(tmpdir(), "ua-report-"));
	try {
		const path = await renderReport(dir, judged, {});
		const body = await readFile(path, "utf8");
		// high section
		assert.match(body, /## High relevance/i);
		assert.match(body, /mongodb.*7\.5\.0/i);
		assert.match(body, /Why it matters here/i);
		assert.match(body, /Your src\/db\.js uses MongoClient/i);
		assert.match(body, /7\.4\.0.*→.*7\.5\.0/);
		assert.match(body, /package\.json.*dependencies\.mongodb/i);
		assert.match(body, /maxPoolSize default changed/i);
		assert.match(body, /npmjs\.com\/package\/mongodb\/v\/7\.5\.0/);
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
});

test("renderReport: medium tier entries include summary, why, upgrade plan", async () => {
	const dir = await mkdtemp(join(tmpdir(), "ua-report-"));
	try {
		const path = await renderReport(dir, judged, {});
		const body = await readFile(path, "utf8");
		assert.match(body, /## Medium relevance/i);
		assert.match(body, /next.*15\.1\.0/i);
		assert.match(body, /15\.0\.0.*→.*15\.1\.0/);
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
});

test("renderReport: low tier entries are briefer (version + notes + source, no plan)", async () => {
	const dir = await mkdtemp(join(tmpdir(), "ua-report-"));
	try {
		const path = await renderReport(dir, judged, {});
		const body = await readFile(path, "utf8");
		assert.match(body, /## Low relevance/i);
		assert.match(body, /mongodb.*7\.4\.2/i);
		// low tier should NOT have an upgrade plan
		const lowSection =
			body.split(/## Low relevance/i)[1]?.split(/## /)[0] ?? "";
		assert.ok(!/→/.test(lowSection), "low tier has no upgrade plan arrow");
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
});

test("renderReport: skipped entries + per-tech errors appear under a ⚠ section", async () => {
	const dir = await mkdtemp(join(tmpdir(), "ua-report-"));
	try {
		const path = await renderReport(dir, judged, {
			mongodb: undefined,
			"mystery-tech": "no changelog source",
			"broken-feed": "source fetch failed",
		});
		const body = await readFile(path, "utf8");
		assert.match(body, /⚠|skipped/i);
		assert.match(body, /mystery-tech.*no changelog source/i);
		assert.match(body, /broken-feed.*source fetch failed/i);
		assert.match(body, /eslint.*skipped/i);
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
});

test("renderReport: skipped entry with a why keeps it (not hardcoded fallback)", async () => {
	const withWhy = [
		{
			tech: "react",
			version: "19.2.7",
			date: "2026-06-01",
			notes: "",
			url: "u",
			tier: "skipped",
			why: "already installed at 19.2.7 per package-lock",
			upgradePlan: null,
		},
	];
	const dir = await mkdtemp(join(tmpdir(), "ua-report-"));
	try {
		const path = await renderReport(dir, withWhy, {});
		const body = await readFile(path, "utf8");
		assert.match(body, /already installed at 19\.2\.7 per package-lock/);
		assert.ok(
			!/not relevant to your usage/.test(body),
			"hardcoded fallback not used when why is present",
		);
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
});

test("renderReport: empty judged + no errors → 'no new updates' report", async () => {
	const dir = await mkdtemp(join(tmpdir(), "ua-report-"));
	try {
		const path = await renderReport(dir, [], {});
		const body = await readFile(path, "utf8");
		assert.match(body, /no new updates/i);
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
});

test("renderReport: isSeedRun=true → report opens with 🌱 first-run banner", async () => {
	const dir = await mkdtemp(join(tmpdir(), "ua-report-"));
	try {
		const path = await renderReport(dir, [], {}, { isSeedRun: true });
		const body = await readFile(path, "utf8");
		assert.match(body, /🌱/);
		assert.match(body, /first run/i);
		assert.match(body, /baseline.*seeded/i);
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
});

test("renderReport: isSeedRun=false (or omitted) → no banner", async () => {
	const dir = await mkdtemp(join(tmpdir(), "ua-report-"));
	try {
		const path = await renderReport(dir, [], {});
		const body = await readFile(path, "utf8");
		assert.ok(!/🌱/.test(body), "no first-run banner on a non-seed run");
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
});

test("renderReport: long raw changelog notes are truncated to a summary, not pasted verbatim", async () => {
	const longNotes = [
		"## [7.5.0](https://github.com/x/y/compare/v7.4.0...v7.5.0) (2026-07-07)",
		"",
		"The MongoDB Node.js team is pleased to announce version 7.5.0!",
		"",
		"### Features",
		"* **NODE-7537:** promote QE string queries",
	].join("\n");
	const entries = [
		{
			tech: "mongodb",
			version: "7.5.0",
			date: "2026-07-07",
			notes: longNotes,
			url: "u",
			tier: "high",
			why: "test",
			upgradePlan: {
				from: "7.4",
				to: "7.5",
				manifestLine: "pkg",
				breaking: "",
			},
		},
	];
	const dir = await mkdtemp(join(tmpdir(), "ua-report-"));
	try {
		const path = await renderReport(dir, entries, {});
		const body = await readFile(path, "utf8");
		// the first meaningful line (not the markdown header) should appear
		assert.match(body, /MongoDB Node.js team is pleased/);
		// the raw markdown header should NOT appear in the bullet
		assert.ok(
			!/## \[7\.5\.0\]/.test(body),
			"markdown headers stripped from report line",
		);
		// the commit-link markdown should NOT be pasted verbatim
		assert.ok(
			!/compare\/v7\.4\.0/.test(body),
			"raw compare URL not in report line",
		);
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
});

test("renderReport: skill entry (tech: owner/repo, plan: npx skills update) renders in High section", async () => {
	const entries = [
		{
			tech: "mattpocock/skills",
			version: "v1.1.0",
			date: "2026-07-08",
			notes: "grill-with-docs: changed interview flow. tdd: minor fix.",
			url: "https://github.com/mattpocock/skills/releases/tag/v1.1.0",
			tier: "high",
			why: "You have grill-with-docs installed (used for stress-testing plans). Breaking change to its interview flow.",
			upgradePlan: {
				from: "v1.0.0",
				to: "v1.1.0",
				manifestLine: "npx skills update grill-with-docs",
				breaking: "grill-with-docs interview flow changed",
			},
		},
	];
	const dir = await mkdtemp(join(tmpdir(), "ua-report-skill-"));
	try {
		const path = await renderReport(dir, entries, {});
		const body = await readFile(path, "utf8");
		assert.match(body, /## High relevance/);
		assert.match(body, /mattpocock\/skills/);
		assert.match(body, /v1\.1\.0/);
		// the upgrade plan uses npx skills update, not a package.json line
		assert.match(body, /npx skills update grill-with-docs/);
		// the why cites the installed skill
		assert.match(body, /grill-with-docs installed/);
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
});
