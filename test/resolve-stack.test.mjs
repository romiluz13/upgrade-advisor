// Test seam: resolveStack(projectPath) → sorted, deduped list of technology names.
// Source of truth: fixture manifests with known contents → expected lists.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { resolveStack } from "../scripts/lib/resolve-stack.mjs";

const fixture = async (files) => {
	const dir = await mkdtemp(join(tmpdir(), "ua-stack-"));
	for (const [path, content] of Object.entries(files)) {
		const full = join(dir, path);
		await mkdir(join(full, ".."), { recursive: true });
		await writeFile(full, content);
	}
	return dir;
};

test("package.json: extracts dependencies + devDependencies names, sorted + deduped", async () => {
	const dir = await fixture({
		"package.json": JSON.stringify({
			name: "demo",
			dependencies: { mongodb: "^6.0.0", next: "^15.0.0", zod: "^3.0.0" },
			devDependencies: { eslint: "^9.0.0", mongodb: "^6.0.0" }, // dup, must collapse
		}),
	});
	try {
		assert.deepEqual(await resolveStack(dir), [
			"eslint",
			"mongodb",
			"next",
			"zod",
		]);
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
});

test("no manifests → empty list (no crash)", async () => {
	const dir = await mkdtemp(join(tmpdir(), "ua-empty-"));
	try {
		assert.deepEqual(await resolveStack(dir), []);
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
});

test("requirements.txt: extracts names, strips versions/extras/comments/includes", async () => {
	const dir = await fixture({
		"requirements.txt": [
			"mongodb==4.6.0",
			"langchain>=0.3.0",
			"# a comment",
			"",
			"uvicorn[standard]>=0.30.0",
			"-r requirements-dev.txt",
			"  indented-pkg  == 1.0  ",
		].join("\n"),
	});
	try {
		assert.deepEqual(await resolveStack(dir), [
			"indented-pkg",
			"langchain",
			"mongodb",
			"uvicorn",
		]);
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
});

test("pyproject.toml: extracts [project] dependencies + [tool.poetry.dependencies] (via python3)", async () => {
	const dir = await fixture({
		"pyproject.toml": [
			"[project]",
			'name = "demo"',
			"dependencies = [",
			'  "mongodb>=4.6",',
			'  "langchain>=0.3",',
			"]",
			"",
			"[tool.poetry.dependencies]",
			'python = "^3.11"',
			'fastapi = "^0.110"',
		].join("\n"),
	});
	try {
		// python is the poetry runtime key, not a dependency — must be excluded
		assert.deepEqual(await resolveStack(dir), [
			"fastapi",
			"langchain",
			"mongodb",
		]);
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
});

test("go.mod: extracts require lines (full module paths), ignores indirect + comments", async () => {
	const dir = await fixture({
		"go.mod": [
			"module github.com/foo/bar",
			"",
			"go 1.22",
			"",
			"require (",
			"	github.com/gin-gonic/gin v1.10.0",
			"	github.com/lib/pq v1.10.0",
			")",
			"",
			"require github.com/google/uuid v1.6.0 // indirect",
		].join("\n"),
	});
	try {
		assert.deepEqual(await resolveStack(dir), [
			"github.com/gin-gonic/gin",
			"github.com/lib/pq",
		]);
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
});

test("Cargo.toml: extracts [dependencies] + [dev-dependencies] crate names (via python3)", async () => {
	const dir = await fixture({
		"Cargo.toml": [
			"[package]",
			'name = "demo"',
			"",
			"[dependencies]",
			'serde = "1.0"',
			'tokio = { version = "1", features = ["full"] }',
			"",
			"[dev-dependencies]",
			'criterion = "0.5"',
		].join("\n"),
	});
	try {
		assert.deepEqual(await resolveStack(dir), ["criterion", "serde", "tokio"]);
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
});

test("Gemfile: extracts gem names, strips versions/options", async () => {
	const dir = await fixture({
		Gemfile: [
			'source "https://rubygems.org"',
			'ruby "3.3.0"',
			"",
			'gem "rails", "~> 7.0"',
			'gem "pg"',
			'gem "puma", group: :production',
			'# gem "commented-out"',
		].join("\n"),
	});
	try {
		assert.deepEqual(await resolveStack(dir), ["pg", "puma", "rails"]);
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
});

test("overrides.yml: add technologies not in manifests, remove unwanted ones", async () => {
	const dir = await fixture({
		"package.json": JSON.stringify({
			name: "demo",
			dependencies: { mongodb: "^6.0", next: "^15.0", eslint: "^9.0" },
		}),
		".upgrade-advisor/overrides.yml": [
			"add:",
			"  - pi", // not a dep — a tool used in the workflow
			"  - vercel", // not a dep — deployment platform
			"remove:",
			"  - eslint", // transitive-ish dev tool, not worth tracking
		].join("\n"),
	});
	try {
		assert.deepEqual(await resolveStack(dir), [
			"mongodb",
			"next",
			"pi",
			"vercel",
		]);
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
});

test("overrides.yml missing → manifest stack unchanged", async () => {
	const dir = await fixture({
		"package.json": JSON.stringify({
			name: "demo",
			dependencies: { mongodb: "^6.0", next: "^15.0" },
		}),
	});
	try {
		assert.deepEqual(await resolveStack(dir), ["mongodb", "next"]);
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
});

test("monorepo: finds manifests in subdirectories (apps/web + integrations/x)", async () => {
	const dir = await fixture({
		"apps/web/package.json": JSON.stringify({
			name: "web",
			dependencies: { next: "^15.0", mongodb: "^6.0" },
		}),
		"integrations/reddit_pulse/pyproject.toml": [
			"[project]",
			'name = "reddit_pulse"',
			'dependencies = ["langchain>=0.3"]',
		].join("\n"),
	});
	try {
		const stack = await resolveStack(dir);
		assert.ok(stack.includes("next"), "next from apps/web");
		assert.ok(stack.includes("mongodb"), "mongodb from apps/web");
		assert.ok(
			stack.includes("langchain"),
			"langchain from integrations/reddit_pulse",
		);
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
});

test("monorepo: does not walk node_modules or .git", async () => {
	const dir = await fixture({
		"apps/web/package.json": JSON.stringify({
			name: "web",
			dependencies: { next: "^15.0" },
		}),
		"node_modules/express/package.json": JSON.stringify({
			name: "express",
			dependencies: {},
		}),
		".git/some/package.json": JSON.stringify({
			name: "ignored",
			dependencies: {},
		}),
	});
	try {
		const stack = await resolveStack(dir);
		assert.ok(stack.includes("next"), "next from apps/web");
		assert.ok(!stack.includes("express"), "node_modules not walked");
		assert.ok(!stack.includes("ignored"), ".git not walked");
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
});
