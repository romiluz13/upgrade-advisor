// Source of truth for week.mjs: known ISO-8601 dates → known ISO weeks.
// (worked examples from the ISO calendar, not derived from the code under test.)
import { test } from "node:test";
import assert from "node:assert/strict";
import { isoWeek } from "../scripts/lib/week.mjs";

test("isoWeek: known dates map to known ISO weeks", () => {
	assert.equal(isoWeek(new Date(Date.UTC(2026, 0, 1))), "2026-W01"); // Thu 2026-01-01
	assert.equal(isoWeek(new Date(Date.UTC(2026, 6, 14))), "2026-W29"); // Tue 2026-07-14
	assert.equal(isoWeek(new Date(Date.UTC(2025, 11, 31))), "2026-W01"); // Wed 2025-12-31 → 2026-W01
	assert.equal(isoWeek(new Date(Date.UTC(2024, 0, 1))), "2024-W01"); // Mon 2024-01-01
	assert.equal(isoWeek(new Date(Date.UTC(2023, 11, 31))), "2023-W52"); // Sun 2023-12-31 → 2023-W52
});
