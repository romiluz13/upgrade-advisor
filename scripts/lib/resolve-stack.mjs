// resolveStack(projectPath) → sorted, deduped list of technology names to watch.
// Pure, deterministic, no network. One parser per manifest type.
//
// The "technology name" is the raw dependency identifier from the manifest
// (npm package name, PyPI project name, Go module path, crate name, gem name).
// Mapping that to a canonical changelog source is the job of ticket 03's
// source map, not this module.

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { execFileSync } from "node:child_process";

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

// package.json → dependencies + devDependencies + peerDependencies keys.
// A malformed or unreadable package.json contributes no names (resilient).
async function parsePackageJson(projectPath) {
  let pkg;
  try {
    const raw = await readFile(join(projectPath, "package.json"), "utf8");
    pkg = JSON.parse(raw);
  } catch {
    return [];
  }
  const deps = { ...pkg.dependencies, ...pkg.devDependencies, ...pkg.peerDependencies };
  return Object.keys(deps);
}

// requirements.txt → one package per line. Strips version specifiers, extras,
// comments, blank lines, and -r/-e include directives. Normalizes PEP 503 names.
async function parseRequirementsTxt(projectPath) {
  let raw;
  try {
    raw = await readFile(join(projectPath, "requirements.txt"), "utf8");
  } catch {
    return [];
  }
  const names = [];
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    if (/^[-]/.test(trimmed)) continue; // -r / -e include directives
    const withoutComment = trimmed.split("#")[0].trim();
    const withoutExtras = withoutComment.replace(/\[[^\]]*\]/, ""); // uvicorn[standard] → uvicorn
    const name = withoutExtras.split(/[<>=!~ ;]/)[0].trim();
    if (name) names.push(name.toLowerCase().replace(/[-_.]+/g, "-")); // PEP 503 normalize
  }
  return names;
}

// pyproject.toml → [project].dependencies + [tool.poetry.dependencies] keys.
// Parsed via python3's stdlib tomllib (canonical TOML parser). Returns [] if
// python3 is unavailable or the file is missing/malformed (resilient — the run
// continues with other manifests).
async function parsePyprojectToml(projectPath) {
  const path = join(projectPath, "pyproject.toml");
  let raw;
  try {
    raw = await readFile(path, "utf8");
  } catch {
    return [];
  }
  const script =
    "import sys,tomllib,json; d=tomllib.loads(sys.stdin.read()); " +
    "deps=list(d.get('project',{}).get('dependencies',[])); " +
    "deps += [k for k in d.get('tool',{}).get('poetry',{}).get('dependencies',{}) if k != 'python']; " +
    "print('\\n'.join(deps))";
  let out;
  try {
    out = execFileSync("python3", ["-c", script], { input: raw, encoding: "utf8" });
  } catch {
    return []; // python3 missing or parse error → degrade gracefully
  }
  return out
    .split(/\r?\n/)
    .map((l) => l.trim().split(/[<>=!~ ;[]/)[0].trim())
    .filter(Boolean)
    .map((n) => n.toLowerCase().replace(/[-_.]+/g, "-"));
}

// go.mod → require lines, full module paths (e.g. github.com/gin-gonic/gin).
// Skips `// indirect` requires — those are transitive, not the project's own deps.
// Handles both block form `require ( ... )` and single-line `require X v1.0`.
async function parseGoMod(projectPath) {
  let raw;
  try {
    raw = await readFile(join(projectPath, "go.mod"), "utf8");
  } catch {
    return [];
  }
  const names = [];
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed.startsWith("require")) continue;
    const rest = trimmed.replace(/^require\s+/, "");
    if (!rest.startsWith("(")) {
      // single-line require: "github.com/x/y v1.0" → take the path
      // skip `// indirect` single-line requires (transitive, not the project's own)
      if (rest.includes("// indirect")) continue;
      const mod = rest.split(/\s+/)[0];
      if (mod) names.push(mod);
    }
  }
  // block form: indented lines inside `require ( ... )`, excluding `// indirect`
  for (const m of raw.matchAll(/^\t\s*([^\s/]+(?:\/[^\s/]+)+)\s+v\S+\s*(?:\/\/.*)?$/gm)) {
    const line = raw.slice(raw.indexOf(m[0])).split("\n")[0];
    if (line.includes("// indirect")) continue;
    names.push(m[1]);
  }
  return names;
}

// Cargo.toml → [dependencies] + [dev-dependencies] crate names (via python3+tomllib).
// Returns [] if python3 is unavailable or the file is missing/malformed (resilient).
async function parseCargoToml(projectPath) {
  const path = join(projectPath, "Cargo.toml");
  let raw;
  try {
    raw = await readFile(path, "utf8");
  } catch {
    return [];
  }
  const script =
    "import sys,tomllib; d=tomllib.loads(sys.stdin.read()); " +
    "deps=list(d.get('dependencies',{}).keys()) + list(d.get('dev-dependencies',{}).keys()); " +
    "print('\\n'.join(deps))";
  let out;
  try {
    out = execFileSync("python3", ["-c", script], { input: raw, encoding: "utf8" });
  } catch {
    return [];
  }
  return out
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
}

// Gemfile → gem "name" declarations. Strips versions, options, comments.
// Skips `ruby "x"` (runtime constraint, not a dependency) and commented-out gems.
async function parseGemfile(projectPath) {
  let raw;
  try {
    raw = await readFile(join(projectPath, "Gemfile"), "utf8");
  } catch {
    return [];
  }
  const names = [];
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    // gem "name", ... or gem 'name', ...
    const m = trimmed.match(/^gem\s+['"]([^'"]+)['"]/);
    if (m) names.push(m[1]);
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
    if (/^add:\s*$/.test(trimmed)) { section = "add"; continue; }
    if (/^remove:\s*$/.test(trimmed)) { section = "remove"; continue; }
    const item = trimmed.match(/^-\s+(.+)/);
    if (item && section) result[section].push(item[1].trim());
  }
  return result;
}
