# Source Map (`sources.yaml`)

The curated source map maps known technology names to their canonical changelog
source. It ships at the skill root (`sources.yaml`).

## Descriptor types

| type | fields | fetcher implemented? |
| --- | --- | --- |
| `github-releases` | `repo: "owner/repo"` | ✅ yes |
| `npm-registry` | `name: "pkg"` (implicit in fallback) | ✅ yes |
| `pypi-registry` | `name: "pkg"` (implicit in fallback) | ✅ yes |
| `changelog-url` | `url: "https://..."` | ❌ not yet — falls through to npm/PyPI |
| `rss` | `url: "https://..."` | ❌ not yet — falls through to npm/PyPI |

## Fallback chain

Every technology resolves to a **chain** of descriptors, tried in order until one
yields a successful fetch:

1. The curated descriptor (if the tech is in `sources.yaml`).
2. `github-releases` if the name is a `github.com/owner/repo` path.
3. `npm-registry` (always appended as a safety net).
4. `pypi-registry` (always appended).

So a tech curated as `changelog-url` (e.g. `mongodb`) whose fetcher isn't
implemented yet still gets fetched via the npm registry (the `mongodb` driver) —
graceful degradation, never a hard "no changelog source" just because the
canonical source type is unimplemented.

## First-run seeding

On the first run for a technology (no `lastSeenVersion` in `state.json`), the
skill **seeds**: it records the latest version as the baseline and surfaces zero
candidates. The skill reports *updates*, not full version history. Subsequent
runs show only true deltas.

## Since-filtering

Each fetcher owns the "newer than `since`" filter (the orchestrator does NOT
re-filter by string comparison — string compare breaks for tags like
`langchain==1.3.8` vs `1.3.13`):

- **github-releases**: the API returns releases newest-first; the fetcher
  collects until it reaches the last-seen tag (exclusive).
- **npm-registry**: filters by publish date (versions published after the
  `since` version's publish date).
- **pypi-registry**: filters by upload time.

## Adding / editing an entry

Open `sources.yaml` and add a top-level key for the technology (use the name as
it appears in the project's manifest) with a `type` and the type's fields:

```yaml
my-tech:
  type: github-releases
  repo: owner/repo
```

If a technology's real changelog is a blog page or RSS feed, use `changelog-url`
or `rss` — but note those fetcher types aren't implemented yet, so the tech will
fall through to the npm/PyPI registry net until a fetcher for that type is added.
