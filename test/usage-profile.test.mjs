// Test seam: usageProfile(projectPath, tech) → structured summary of which
// source files reference the technology. Fixture codebase, deterministic.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { usageProfile } from "../scripts/lib/usage-profile.mjs";

const fixture = async (files) => {
	const dir = await mkdtemp(join(tmpdir(), "ua-usage-"));
	for (const [path, content] of Object.entries(files)) {
		const full = join(dir, path);
		await mkdir(join(full, ".."), { recursive: true });
		await writeFile(full, content);
	}
	return dir;
};

test("usageProfile: finds files referencing the tech, with sample matching lines", async () => {
	const dir = await fixture({
		"src/db.js": [
			'import { MongoClient } from "mongodb";',
			"// mongodb driver connection helper",
			"// see mongodb docs for connection string options",
		].join("\n"),
		"src/index.js": 'console.log("hello");',
		"src/util.js": "// uses mongodb driver internally",
	});
	try {
		const profile = await usageProfile(dir, "mongodb");
		assert.equal(profile.tech, "mongodb");
		assert.equal(profile.fileCount, 2, "2 files reference mongodb");
		assert.equal(profile.matchCount, 4, "4 mongodb-word matches total");
		const dbFile = profile.files.find((f) => f.path.endsWith("src/db.js"));
		assert.ok(dbFile, "src/db.js should be in the profile");
		assert.equal(dbFile.lines.length, 3, "db.js has 3 matching lines");
		assert.match(dbFile.lines[0].line, /mongodb/i);
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
});

test("usageProfile: a tech the project doesn't use → empty summary, no crash", async () => {
	const dir = await fixture({
		"src/index.js": 'console.log("hello");',
	});
	try {
		const profile = await usageProfile(dir, "rust");
		assert.equal(profile.tech, "rust");
		assert.equal(profile.fileCount, 0);
		assert.equal(profile.matchCount, 0);
		assert.deepEqual(profile.files, []);
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
});

test("usageProfile: skips node_modules and .git directories", async () => {
	const dir = await fixture({
		"src/app.js": 'import "mongodb";',
		"node_modules/mongodb/index.js": 'module.exports = "mongodb";',
		".git/config": "mongodb mention in git config",
	});
	try {
		const profile = await usageProfile(dir, "mongodb");
		assert.equal(
			profile.fileCount,
			1,
			"only src/app.js, not node_modules or .git",
		);
		assert.ok(profile.files[0].path.endsWith("src/app.js"));
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
});

test("usageProfile: skips lockfiles + build artifacts (package-lock, tsbuildinfo, lockfiles)", async () => {
	const dir = await fixture({
		"src/app.js": 'import "mongodb";',
		"package-lock.json": '{"mongodb": "6.0"}',
		"tsconfig.tsbuildinfo": "mongodb mongodb mongodb",
		"pnpm-lock.yaml": "mongodb: 6.0",
	});
	try {
		const profile = await usageProfile(dir, "mongodb");
		assert.equal(
			profile.fileCount,
			1,
			"only src/app.js — lockfiles + build artifacts skipped",
		);
		assert.ok(profile.files[0].path.endsWith("src/app.js"));
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
});
