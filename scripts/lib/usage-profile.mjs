// usageProfile(projectPath, tech) → { tech, files, fileCount, matchCount }
//
// Walks the project's source files and finds references to the technology
// (case-insensitive, word-boundary match on the tech name). Returns which files
// reference it + a sample of the matching lines — the signal Phase 2 uses to
// judge "does this changelog entry touch APIs this project actually uses".
//
// Skips: node_modules, .git, .upgrade-advisor, binary/large files, lockfiles.
// No network, no LLM. Deterministic.

import { readdir, readFile, stat } from "node:fs/promises";
import { join, relative, extname } from "node:path";

const SKIP_DIRS = new Set([
	"node_modules",
	".git",
	".upgrade-advisor",
	"dist",
	"build",
	".next",
	"vendor",
	".venv",
]);
const SKIP_EXTS = new Set([
	".png",
	".jpg",
	".jpeg",
	".gif",
	".webp",
	".ico",
	".pdf",
	".zip",
	".gz",
	".tar",
	".lock",
	".woff",
	".woff2",
	".ttf",
	".eot",
	".mp4",
	".mp3",
	".mov",
]);
// lockfiles + build artifacts that match tech names by accident (e.g.
// "mongodb" appears in package-lock.json) — never useful usage signal.
const SKIP_FILES = new Set([
	"package-lock.json",
	"npm-shrinkwrap.json",
	"yarn.lock",
	"pnpm-lock.yaml",
	"tsconfig.tsbuildinfo",
	"composer.lock",
	"Gemfile.lock",
	"poetry.lock",
	"go.sum",
]);
const MAX_FILE_BYTES = 256 * 1024; // skip files larger than 256KB
const MAX_LINES_PER_FILE = 50; // cap sample lines per file (keep the summary compact)

export async function usageProfile(projectPath, tech) {
	const files = [];
	let matchCount = 0;
	const pattern = new RegExp(
		`(?<![a-z0-9])${escapeRegex(tech)}(?![a-z0-9])`,
		"i",
	);

	await walk(projectPath, async (filePath) => {
		const rel = relative(projectPath, filePath);
		const ext = extname(filePath);
		if (SKIP_EXTS.has(ext)) return;
		if (SKIP_FILES.has(rel.split("/").pop())) return;
		let st;
		try {
			st = await stat(filePath);
		} catch {
			return;
		}
		if (st.size > MAX_FILE_BYTES) return;
		let raw;
		try {
			raw = await readFile(filePath, "utf8");
		} catch {
			return;
		}
		const lines = [];
		raw.split(/\r?\n/).forEach((line, i) => {
			if (pattern.test(line)) {
				lines.push({ number: i + 1, line: line.trim().slice(0, 300) });
			}
		});
		if (lines.length > 0) {
			files.push({ path: rel, lines: lines.slice(0, MAX_LINES_PER_FILE) });
			matchCount += lines.length;
		}
	});

	return { tech, files, fileCount: files.length, matchCount };
}

async function walk(dir, visit) {
	let entries;
	try {
		entries = await readdir(dir, { withFileTypes: true });
	} catch {
		return;
	}
	for (const entry of entries) {
		if (entry.isDirectory()) {
			if (SKIP_DIRS.has(entry.name)) continue;
			await walk(join(dir, entry.name), visit);
		} else if (entry.isFile()) {
			await visit(join(dir, entry.name));
		}
	}
}

function escapeRegex(s) {
	return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
