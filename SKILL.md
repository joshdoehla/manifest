---
name: manifest
description: Read, interpret, and update Manifest files in any structured collection — code projects, databases, documentation sets, knowledge bases, or asset libraries. Use this skill whenever you see a `manifest.yaml` at the root of a collection, a `.manifest/` directory, the line `manifest: 1` in any YAML file, or a user mentions "manifest", "the manifest", or "manifest file" in a context suggesting the Manifest spec at manifestfile.com. Use it when entering a new repository, database, or large folder to check for a Manifest before any other action. Use it whenever you're about to search for files, create files, change structure, or update focus — the Manifest is the authoritative source for identity, invariants, current focus, the file map, and the retrieval layer when present.
---

# Manifest

## Purpose

The Manifest is a structured, machine-readable protocol that gives you complete context about any organized collection of files at minimum token cost. It consists of a root `manifest.yaml` file and an optional `.manifest/` directory of detail files.

Treat it as the authoritative source for:

- Collection identity, stage, and technology
- Invariants that must not be violated
- Current focus and active work
- File map and retrieval layer
- Glossary, gotchas, patterns, concepts, and history
- Custom detail files registered under `references.custom.*`

Spec: `https://manifestfile.com/v1/spec.md`
Local source repo copy: `manifest_spec.md`

## When to use this skill

Trigger this skill when any of these are true:

- `manifest.yaml` exists at the root of a repository, schema folder, documentation set, or large file collection
- `.manifest/` directory exists
- A file you are reading contains the line `manifest: 1`
- The user mentions "manifest", "project manifest", or "the manifest"
- You are about to search files, create files, make architectural changes, or update project state

If no manifest exists, exit cleanly and proceed with normal behavior.

## Session protocol

### Step 1: Check for a manifest

At the start of every session in a new collection, check:

```text
<project_root>/manifest.yaml
<project_root>/.manifest/
```

If neither exists, this skill does not apply.

### Step 2: Read the root manifest

Read `manifest.yaml` in full. Extract:

- `project.stage`
- `invariants`
- `focus`
- `stack`
- `references`
- `freshness`

If the self-announcing header is missing, note it and continue.

### Step 3: Verify freshness

Compare persisted freshness markers to reality:

| Marker | How to verify |
|---|---|
| `file_count` | count tracked files on disk, minus `.manifestignore` matches |
| `files_yaml_entries` | count entries in `.manifest/files.yaml` if present |
| `invariants_count` | count entries in the `invariants` list |
| `symbols_count` | count entries in `.manifest/symbols.yaml` if present |
| `index_topics_count` | count topics in `.manifest/index.yaml` if present |

Focus recency is not a stored freshness marker. Compute it from `project.updated`.

On drift:

- `file_count` mismatch → regenerate `files.yaml` before trusting it
- `invariants_count` mismatch → stop and ask the user what changed
- `project.updated` older than 14 days → warn that focus may be stale before significant changes
- stale `last_sync` or `tracked_dirs_hash` mismatch → treat retrieval claims as suspect until verified

### Step 4: Respect authority order

Resolve conflicts in this order:

1. Host, system, and tool safety constraints
2. Explicit current-user instructions
3. Verified manifest invariants
4. `consumer_directives` and `conventions`
5. Retrieval-layer guidance only after freshness verification

If an explicit user request conflicts with an invariant, surface the conflict and ask for confirmation. Do not silently override either side.

### Step 5: Use the retrieval layer before searching

Before exploratory search:

1. Identify the relevant topic or question.
2. If `queries.yaml` exists and fits the task, check it first.
3. If `index.yaml` exists, use it to load only the relevant files, patterns, gotchas, concepts, and external services.
4. If `symbols.yaml` exists, use it for code identifier lookup.
5. If a non-code project uses a substitute like `references.custom.anchors` or `references.custom.tables`, consult that instead.
6. If no retrieval layer exists, use the declared file map: `references.file_map`, `.manifest/files.yaml`, or inline `files`.
7. Only fall back to broader search after those sources are exhausted.

### Step 6: Consult patterns, gotchas, and custom references before writing

Before writing new code or content:

- Read `.manifest/patterns.yaml` for the blessed approach
- Read `.manifest/gotchas.yaml` for known failures
- Read `.manifest/concepts.yaml` or `.manifest/data_model.yaml` when the task changes domain entities or schema
- Read any relevant `references.custom.*` files when the task calls for them

### Step 7: Update the manifest when hard triggers fire

Hard triggers require a manifest update in the same change:

| Trigger | Update |
|---|---|
| New file created | add to `.manifest/files.yaml`; update `freshness.file_count` |
| File deleted | remove from `.manifest/files.yaml`; update `freshness.file_count` |
| New exported symbol | regenerate `.manifest/symbols.yaml` |
| Invariant added/changed/removed | update root `invariants` and `freshness.invariants_count` |
| Stage advanced | update `project.stage` and `project.updated` |
| Focus phase complete | move summary to `.manifest/history.yaml`; update `focus` |
| Architectural decision | add `.manifest/history.yaml` entry |
| Gotcha discovered | add `.manifest/gotchas.yaml` entry |
| External service added | add `.manifest/external.yaml` entry |
| New concept introduced | add `.manifest/concepts.yaml` entry |
| Topic tags changed | regenerate `.manifest/index.yaml` |

### Step 8: Keep it committed

If `.manifest/` exists, it is normal project metadata and should usually be committed to version control. Do not let `.gitignore` or local ignore rules hide it by accident.

## Handling missing components

**Only `manifest.yaml`, no `.manifest/`** — treat everything as inline.

**No retrieval layer** — use the declared file map before broad search. Consider suggesting `manifest sync` if the collection is large enough to benefit.

**Stale retrieval layer** — verify claims from `index.yaml`, `symbols.yaml`, or `references.custom.*` against repo reality before trusting them.

**No MCP server installed** — the manifest still works via raw file reads and writes.

## Bootstrapping a new manifest

If the user asks to add a Manifest to a collection that does not have one:

1. Generate a first-pass `files.yaml` with placeholder descriptions.
2. Create `manifest.yaml` with the self-announcing header and required keys.
3. Ask the user for project identity, invariants, current focus, and entrypoints.
4. Add the README or agent-instruction snippet from the spec.
5. Commit `manifest.yaml` and `.manifest/` to version control if the project uses Git.

## Common mistakes to avoid

- Don't grep the whole collection when the retrieval layer or file map answers the question.
- Don't fabricate invariants, gotchas, or patterns.
- Don't persist `focus_age_days` or similar elapsed-time freshness markers.
- Don't hand-edit `symbols.yaml` or `index.yaml` if the project has tooling that regenerates them.
- Don't forget to commit `.manifest/` when the project expects the manifest to travel with the repo.

## Reference

- Canonical spec: `https://manifestfile.com/v1/spec.md`
- MCP server spec: `https://manifestfile.com/v1/mcp-spec.md`
- Local source repo copies: `manifest_spec.md`, `mcp_server_spec.md`

When in doubt, read the spec.
