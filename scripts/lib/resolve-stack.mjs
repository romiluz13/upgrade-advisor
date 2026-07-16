// resolveStack(projectPath) → sorted, deduped list of technology names to watch.
// Pure, deterministic, no network. One parser per manifest type.
//
// The "technology name" is the raw dependency identifier from the manifest
// (npm package name, PyPI project name, Go module path, crate name, gem name).
// Mapping that to a canonical changelog source is the job of ticket 03's
// source map, not this module.

import { readFile, readdir } from "node:fs/promises";
import { join, relative } from "node:path";
import { execFileSync } from "node:child_process";

const SKIP_DIRS = new Set([
	"node_modules",
	".git",
	".upgrade-advisor",
	"dist",
	"build",
	".next",
	"vendor",
	".venv",
	".cache",
	"coverage",
	".turbo",
]);

const parsers = [
	parsePackageJson, // Node: package.json
	parseRequirementsTxt, // Python: requirements.txt
	parsePyprojectToml, // Python: pyproject.toml (via python3+tomllib)
	parseGoMod, // Go: go.mod
	parseCargoToml, // Rust: Cargo.toml (via python3+tomllib)
	parseGemfile, // Ruby: Gemfile
];

export async function resolveStack(projectPath) {
	const names = new Set();
	for (const parse of parsers) {
		const got = await parse(projectPath).catch(() => []);
		for (const n of got) names.add(n);
	}
	// apply overrides (add non-dep techs, remove unwanted deps)
	const { add, remove } = await parseOverrides(projectPath);
	for (const n of add) names.add(n);
	for (const n of remove) names.delete(n);
	return [...names].sort();
}

// Recursively find all files named `filename` under `dir`, skipping SKIP_DIRS.
// Returns absolute paths. Used by each parser to discover manifests in monorepos.
async function findManifests(dir, filename) {
	const found = [];
	async function walk(d) {
		let entries;
		try {
			entries = await readdir(d, { withFileTypes: true });
		} catch {
			return;
		}
		for (const entry of entries) {
			if (entry.isDirectory()) {
				if (SKIP_DIRS.has(entry.name)) continue;
				await walk(join(d, entry.name));
			} else if (entry.isFile() && entry.name === filename) {
				found.push(join(d, entry.name));
			}
		}
	}
	await walk(dir);
	return found;
}

// package.json → dependencies + devDependencies + peerDependencies keys.
// Finds ALL package.json files recursively (monorepo support). A malformed
// or unreadable file contributes no names (resilient).
async function parsePackageJson(projectPath) {
	const paths = await findManifests(projectPath, "package.json");
	const names = [];
	for (const path of paths) {
		let pkg;
		try {
			pkg = JSON.parse(await readFile(path, "utf8"));
		} catch {
			continue;
		}
		const deps = {
			...pkg.dependencies,
			...pkg.devDependencies,
			...pkg.peerDependencies,
		};
		for (const n of Object.keys(deps)) names.push(n);
	}
	return names;
}

// requirements.txt → one package per line. Finds ALL requirements.txt files
// recursively (monorepo support). Strips version specifiers, extras, comments,
// blank lines, and -r/-e include directives. Normalizes PEP 503 names.
async function parseRequirementsTxt(projectPath) {
	const paths = await findManifests(projectPath, "requirements.txt");
	const names = [];
	for (const path of paths) {
		let raw;
		try {
			raw = await readFile(path, "utf8");
		} catch {
			continue;
		}
		for (const line of raw.split(/\r?\n/)) {
			const trimmed = line.trim();
			if (!trimmed || trimmed.startsWith("#")) continue;
			if (/^[-]/.test(trimmed)) continue;
			const withoutComment = trimmed.split("#")[0].trim();
			const withoutExtras = withoutComment.replace(/\[[^\]]*\]/, "");
			const name = withoutExtras.split(/[<>=!~ ;]/)[0].trim();
			if (name) names.push(name.toLowerCase().replace(/[-_.]+/g, "-"));
		}
	}
	return names;
}

// pyproject.toml → [project].dependencies + [tool.poetry.dependencies] keys.
// Finds ALL pyproject.toml files recursively (monorepo support). Parsed via
// python3's stdlib tomllib. Returns [] if python3 is unavailable.
async function parsePyprojectToml(projectPath) {
	const paths = await findManifests(projectPath, "pyproject.toml");
	const allDeps = [];
	for (const path of paths) {
		let raw;
		try {
			raw = await readFile(path, "utf8");
		} catch {
			continue;
		}
		const script =
			"import sys,tomllib,json; d=tomllib.loads(sys.stdin.read()); " +
			"deps=list(d.get('project',{}).get('dependencies',[])); " +
			"deps += [k for k in d.get('tool',{}).get('poetry',{}).get('dependencies',{}) if k != 'python']; " +
			"print('\\n'.join(deps))";
		try {
			const out = execFileSync("python3", ["-c", script], {
				input: raw,
				encoding: "utf8",
			});
			for (const l of out.split(/\r?\n/)) {
				const name = l
					.trim()
					.split(/[<>=!~ ;[]/)[0]
					.trim();
				if (name) allDeps.push(name.toLowerCase().replace(/[-_.]+/g, "-"));
			}
		} catch {}
	}
	return allDeps;
}

// go.mod → require lines, full module paths. Finds ALL go.mod files recursively.
// Skips `// indirect` requires. Handles block + single-line forms.
async function parseGoMod(projectPath) {
	const paths = await findManifests(projectPath, "go.mod");
	const names = [];
	for (const path of paths) {
		let raw;
		try {
			raw = await readFile(path, "utf8");
		} catch {
			continue;
		}
		for (const line of raw.split(/\r?\n/)) {
			const trimmed = line.trim();
			if (!trimmed.startsWith("require")) continue;
			const rest = trimmed.replace(/^require\s+/, "");
			if (!rest.startsWith("(")) {
				if (rest.includes("// indirect")) continue;
				const mod = rest.split(/\s+/)[0];
				if (mod) names.push(mod);
			}
		}
		for (const m of raw.matchAll(
			/^\t\s*([^\s/]+(?:\/[^\s/]+)+)\s+v\S+\s*(?:\/\/.*)?$/gm,
		)) {
			const line = raw.slice(raw.indexOf(m[0])).split("\n")[0];
			if (line.includes("// indirect")) continue;
			names.push(m[1]);
		}
	}
	return names;
}

// Cargo.toml → [dependencies] + [dev-dependencies] crate names. Finds ALL
// Cargo.toml files recursively. Parsed via python3+tomllib.
async function parseCargoToml(projectPath) {
	const paths = await findManifests(projectPath, "Cargo.toml");
	const allDeps = [];
	for (const path of paths) {
		let raw;
		try {
			raw = await readFile(path, "utf8");
		} catch {
			continue;
		}
		const script =
			"import sys,tomllib; d=tomllib.loads(sys.stdin.read()); " +
			"deps=list(d.get('dependencies',{}).keys()) + list(d.get('dev-dependencies',{}).keys()); " +
			"print('\\n'.join(deps))";
		try {
			const out = execFileSync("python3", ["-c", script], {
				input: raw,
				encoding: "utf8",
			});
			for (const l of out.split(/\r?\n/)) {
				const name = l.trim();
				if (name) allDeps.push(name);
			}
		} catch {}
	}
	return allDeps;
}

// Gemfile → gem "name" declarations. Finds ALL Gemfile files recursively.
// Strips versions, options, comments. Skips `ruby "x"` (runtime constraint).
async function parseGemfile(projectPath) {
	const paths = await findManifests(projectPath, "Gemfile");
	const names = [];
	for (const path of paths) {
		let raw;
		try {
			raw = await readFile(path, "utf8");
		} catch {
			continue;
		}
		for (const line of raw.split(/\r?\n/)) {
			const trimmed = line.trim();
			if (!trimmed || trimmed.startsWith("#")) continue;
			const m = trimmed.match(/^gem\s+['"]([^'"]+)['"]/);
			if (m) names.push(m[1]);
		}
	}
	return names;
}

// .upgrade-advisor/overrides.yml → { add: string[], remove: string[] }.
// Minimal line-based parser for this controlled two-key list format only —
// not a general YAML parser. Returns { add: [], remove: [] } if missing/malformed.
async function parseOverrides(projectPath) {
	const path = join(projectPath, ".upgrade-advisor", "overrides.yml");
	let raw;
	try {
		raw = await readFile(path, "utf8");
	} catch {
		return { add: [], remove: [] };
	}
	const result = { add: [], remove: [] };
	let section = null;
	for (const line of raw.split(/\r?\n/)) {
		const trimmed = line.trim();
		if (!trimmed || trimmed.startsWith("#")) continue;
		if (/^add:\s*$/.test(trimmed)) {
			section = "add";
			continue;
		}
		if (/^remove:\s*$/.test(trimmed)) {
			section = "remove";
			continue;
		}
		const item = trimmed.match(/^-\s+(.+)/);
		if (item && section) result[section].push(item[1].trim());
	}
	return result;
}
