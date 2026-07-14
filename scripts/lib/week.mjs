// ISO-8601 week number → "YYYY-Www" (zero-padded week).
// Source of truth: the ISO 8601 calendar algorithm (independent of any caller).
// Thursday-based: the ISO week-year is determined by the Thursday of that week.
export function isoWeek(date = new Date()) {
	const d = new Date(
		Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
	);
	// Set to nearest Thursday: current date + 3 - (day-of-week, Mon=1..Sun=7)
	const day = d.getUTCDay();
	const thursday = new Date(d);
	thursday.setUTCDate(d.getUTCDate() + (3 - ((day + 6) % 7)));
	const year = thursday.getUTCFullYear();
	const jan1 = new Date(Date.UTC(year, 0, 4));
	const week =
		1 +
		Math.round(
			((thursday - jan1) / 86400000 - 3 + ((jan1.getUTCDay() + 6) % 7)) / 7,
		);
	return `${year}-W${String(week).padStart(2, "0")}`;
}
