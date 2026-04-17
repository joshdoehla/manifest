# Manifest MCP Server Specification v1.0

A Model Context Protocol server that exposes Manifest operations as tools, so any MCP-compatible LLM client can read, query, and update manifests efficiently.

**Canonical URL:** `https://manifestfile.com/v1/mcp-spec.md`
**Server version:** 1
**Targets spec version:** 1

---

## Purpose

The MCP server is the efficient I/O layer for Manifests. Without it, a consumer reads raw YAML files and maintains them by hand-editing text. With it, a consumer calls typed, validated operations: topic lookup, freshness verification, file entry addition, focus update, retrieval layer regeneration.

The server is optional. A manifest is fully usable with raw file reads and writes. The server adds efficiency, type safety, and automation — not capability.

---

## Design principles

```yaml
comprehensive_coverage:
  desc: Expose enough tools that an LLM never needs to hand-edit YAML.
  impl: One tool per manifest operation, covering read, query, and update.

no_surprises:
  desc: Every tool does exactly one thing. Names are verbs. Inputs and outputs are typed.
  impl: Consistent naming (manifest_verb_noun). Zod/Pydantic schemas for I/O.

read_heavy:
  desc: Most calls are reads. Reads must be fast and cheap.
  impl: Cache parsed YAML in memory; invalidate on file mtime change.

atomic_writes:
  desc: Writes never leave a manifest in an inconsistent state.
  impl: Write to temp file, validate against schema, then atomic rename.

safe_by_default:
  desc: Destructive operations are rare; most writes are additive.
  impl: All file-removal tools are marked destructiveHint; no single tool overwrites an entire file.
```

---

## Tool catalog

### Discovery

#### `manifest_discover`

Locate manifests in a workspace.

```yaml
inputs:
  workspace_root: string (path)
outputs:
  manifests:
    - path: string (absolute path to manifest.yaml)
      project_id: string
      stage: string
      is_subproject: boolean
      freshness:
        last_sync: string (ISO 8601)
        drift_detected: boolean
annotations:
  readOnlyHint: true
  idempotentHint: true
```

Behavior: walks the workspace looking for `manifest.yaml` at the root and in each `subprojects[].path`. Returns one entry per manifest found. Computes drift by comparing `freshness` markers to reality.

### Read operations

#### `manifest_read_root`

Read the root `manifest.yaml`.

```yaml
inputs:
  workspace_root: string (path)
  subproject_id: string (optional; for monorepos)
outputs:
  manifest: object (the full parsed YAML)
annotations:
  readOnlyHint: true
  idempotentHint: true
```

#### `manifest_read_detail`

Read a specific detail file under `.manifest/`.

```yaml
inputs:
  workspace_root: string (path)
  file: enum [files, glossary, gotchas, patterns, data_model, external, history, concepts, index, queries, symbols, taxonomy]
  subproject_id: string (optional)
outputs:
  content: object (parsed YAML)
  path: string (resolved file path)
annotations:
  readOnlyHint: true
  idempotentHint: true
```

Behavior: reads a standard detail file referenced by the spec. Use `manifest_read_custom_detail` for anything registered under `references.custom.*`.

#### `manifest_read_custom_detail`

Read a custom detail file or directory entry registered under `references.custom.*`.

```yaml
inputs:
  workspace_root: string (path)
  custom_key: string
  relative_path: string (optional; required when the custom reference is a directory)
  subproject_id: string (optional)
outputs:
  content: object|string (parsed YAML/JSON when structured; raw text otherwise)
  path: string (resolved file path)
  reference_root: string (the path stored under references.custom.<custom_key>)
  is_directory_reference: boolean
annotations:
  readOnlyHint: true
  idempotentHint: true
```

Behavior:

- Resolve `references.custom.<custom_key>` from the selected manifest.
- If it resolves to a file, read and return that file.
- If it resolves to a directory, require `relative_path`, resolve it within that directory, and reject path traversal.
- Return parsed structured content when the target is YAML or JSON; otherwise return raw text.

#### `manifest_verify_freshness`

Check freshness markers against repo state.

```yaml
inputs:
  workspace_root: string (path)
  subproject_id: string (optional)
outputs:
  in_sync: boolean
  drift:
    - marker: string (which marker is stale)
      expected: any (value in manifest)
      actual: any (computed from reality)
      severity: enum [info, warn, error]
      recommendation: string (how to resolve)
annotations:
  readOnlyHint: true
  idempotentHint: true
```

Behavior: freshness markers compare persisted manifest state to repo reality. Focus recency is not a stored marker; if `project.updated` is older than 14 days, the server may return an informational drift item such as `focus_recency` without treating it as a manifest mismatch.

### Query operations (retrieval layer)

#### `manifest_lookup_topic`

Query the topic index.

```yaml
inputs:
  workspace_root: string (path)
  topic: string
  subproject_id: string (optional)
outputs:
  found: boolean
  topic_entry:
    files: [string]
    patterns: [string]
    gotchas: [string]
    external: [string]
    concepts: [string]
    invariants: [string]
    history: [string]
  related_topics: [string] (topics that share tagged entries with this one)
annotations:
  readOnlyHint: true
  idempotentHint: true
```

#### `manifest_lookup_query`

Match a natural-language query against `queries.yaml`.

```yaml
inputs:
  workspace_root: string (path)
  query: string
  match_mode: enum [exact, substring, fuzzy]  (default: substring)
  subproject_id: string (optional)
outputs:
  matches:
    - query: string (the matched question)
      answer: string (if inline) OR answer_in: string (if reference)
      related_files: [string]
      related_patterns: [string]
      related_gotchas: [string]
      invariants: [string]
      score: number (0-1 for fuzzy; 1 for exact)
annotations:
  readOnlyHint: true
  idempotentHint: true
```

#### `manifest_lookup_symbol`

Find a code symbol.

```yaml
inputs:
  workspace_root: string (path)
  symbol: string
  subproject_id: string (optional)
outputs:
  found: boolean
  entry:
    file: string
    line: integer
    kind: enum [function, type, class, constant, variable]
    exported: boolean
    used_by: [string]
annotations:
  readOnlyHint: true
  idempotentHint: true
```

#### `manifest_list_topics`

List all topics known to the retrieval layer.

```yaml
inputs:
  workspace_root: string (path)
  subproject_id: string (optional)
outputs:
  topics: [string]
  declared_in_taxonomy: boolean  (true if taxonomy.yaml exists)
annotations:
  readOnlyHint: true
  idempotentHint: true
```

### Write operations

#### `manifest_update_focus`

Update the `focus` block in `manifest.yaml`.

```yaml
inputs:
  workspace_root: string (path)
  goal: string
  branch: string (optional)
  files_in_flight: [string] (optional)
  blockers: [string] (optional)
  next: [string] (optional)
  archive_previous_to_history: boolean (default: true)
  subproject_id: string (optional)
outputs:
  updated: boolean
  previous_focus: object (the focus that was replaced)
  history_entry_added: object (if archived)
annotations:
  readOnlyHint: false
  destructiveHint: false
  idempotentHint: false
```

Behavior: if `archive_previous_to_history` is true, prepend a `.manifest/history.yaml` entry with `kind: phase`, `title` from old `focus.goal`, and date = today.

#### `manifest_add_file`

Add an entry to `files.yaml`.

```yaml
inputs:
  workspace_root: string (path)
  path: string (file path)
  role: enum [entrypoint, api, worker, lib, config, schema, test, asset, doc]
  status: enum [planned, scaffold, draft, stable, deprecated]
  description: string
  topics: [string] (optional)
  subproject_id: string (optional)
outputs:
  added: boolean
  file_count: integer (new total)
annotations:
  readOnlyHint: false
  idempotentHint: true  (adding the same entry twice is a no-op)
```

Behavior: if an entry for the path exists, update it rather than duplicating.

#### `manifest_add_gotcha`

Add an entry to `gotchas.yaml`.

```yaml
inputs:
  workspace_root: string (path)
  id: string
  symptom: string
  cause: string
  fix: string
  topics: [string] (optional)
  subproject_id: string (optional)
outputs:
  added: boolean
annotations:
  readOnlyHint: false
  idempotentHint: false
```

#### `manifest_add_pattern`

Add an entry to `patterns.yaml`.

```yaml
inputs:
  workspace_root: string (path)
  id: string
  when: string
  how: string
  example_files: [string] (optional)
  topics: [string] (optional)
  subproject_id: string (optional)
outputs:
  added: boolean
annotations:
  readOnlyHint: false
  idempotentHint: false
```

#### `manifest_add_concept`

Add an entry to `concepts.yaml`.

```yaml
inputs:
  workspace_root: string (path)
  name: string
  is_a: string (optional)
  has_many: [string] (optional)
  belongs_to: string (optional)
  becomes: string (optional)
  enforced_by: [string] (optional)
  defined_in: [string] (optional)
  topics: [string] (optional)
  subproject_id: string (optional)
outputs:
  added: boolean
annotations:
  readOnlyHint: false
  idempotentHint: false
```

#### `manifest_add_history`

Add an entry to `history.yaml`.

```yaml
inputs:
  workspace_root: string (path)
  kind: enum [decision, pivot, gotcha_resolved, tooling, phase]
  title: string
  why: string
  impact: string (optional)
  topics: [string] (optional)
  subproject_id: string (optional)
outputs:
  added: boolean
annotations:
  readOnlyHint: false
  idempotentHint: false
```

### Maintenance operations

#### `manifest_sync`

Full refresh of auto-derivable content.

```yaml
inputs:
  workspace_root: string (path)
  scope: enum [all, files, symbols, index, freshness]  (default: all)
  dry_run: boolean (default: false)
  subproject_id: string (optional)
outputs:
  changes:
    files_added: integer
    files_removed: integer
    files_updated: integer
    symbols_regenerated: boolean
    index_regenerated: boolean
    freshness_updated: boolean
  warnings: [string]
annotations:
  readOnlyHint: false
  destructiveHint: false
  idempotentHint: true  (running twice in a row produces the same result)
```

Behavior: regenerates auto-derivable files while preserving hand-authored fields. Dry-run reports what would change without writing.

#### `manifest_lint`

Schema validation and consistency checks.

```yaml
inputs:
  workspace_root: string (path)
  strict: boolean (default: false)
  subproject_id: string (optional)
outputs:
  valid: boolean
  errors:
    - file: string
      path: string (YAML path)
      message: string
      severity: enum [error, warning]
annotations:
  readOnlyHint: true
  idempotentHint: true
```

Checks:

- Self-announcing header present on `manifest.yaml`
- Required keys present
- Topic tags consistent with `taxonomy.yaml` if present
- All `answer_in`, `example_files`, and similar cross-references resolve
- All `references.custom.*` targets resolve, and directory-backed references require valid child paths when queried
- All `invariants` IDs referenced from elsewhere exist
- Any custom detail file whose entries expose `topics:` is indexable by `manifest_sync`
- YAML parses against JSON Schemas

#### `manifest_init`

Bootstrap a new manifest for a project that doesn't have one.

```yaml
inputs:
  workspace_root: string (path)
  project_name: string
  project_id: string
  stage: enum [concept, architecture, scaffold, alpha, beta, production]
  owner: string
  include_spec_bundle: boolean (default: false)
outputs:
  created:
    - manifest.yaml
    - .manifest/files.yaml
    - .manifest/SPEC/ (if include_spec_bundle)
  next_steps: [string] (prompts the LLM to ask the user for invariants, focus, etc.)
annotations:
  readOnlyHint: false
  idempotentHint: false
  openWorldHint: true
```

### Acceptance examples

These examples describe the minimum behavior a compliant server should demonstrate.

**Standard detail read**

```yaml
call: manifest_read_detail
inputs:
  workspace_root: /workspace/docs
  file: patterns
expect:
  path: /workspace/docs/.manifest/patterns.yaml
  content: parsed YAML object
```

**Custom file read**

```yaml
call: manifest_read_custom_detail
inputs:
  workspace_root: /workspace/handbook
  custom_key: anchors
expect:
  reference_root: .manifest/anchors.yaml
  is_directory_reference: false
  path: /workspace/handbook/.manifest/anchors.yaml
```

**Custom directory read**

```yaml
call: manifest_read_custom_detail
inputs:
  workspace_root: /workspace/product
  custom_key: runbooks
  relative_path: billing/outage.yaml
expect:
  is_directory_reference: true
  path: /workspace/product/.manifest/runbooks/billing/outage.yaml
```

**Stale retrieval layer vs repo reality**

```yaml
call: manifest_verify_freshness
inputs:
  workspace_root: /workspace/app
expect:
  drift:
    - marker: tracked_dirs_hash
      severity: warn
      recommendation: regenerate retrieval-layer files before trusting them
    - marker: focus_recency
      severity: info
      recommendation: confirm focus if significant work is about to begin
```

---

## Installation and registration

The server runs over stdio or streamable HTTP. Registration depends on the MCP client:

**Claude Desktop / Claude Code** — add to `mcp_servers` in the client config:

```json
{
  "mcpServers": {
    "manifest": {
      "command": "node",
      "args": ["/path/to/manifest-mcp/dist/server.js"]
    }
  }
}
```

**Remote MCP clients** — deploy the HTTP variant and register the URL:

```json
{
  "mcp_servers": [
    {
      "type": "url",
      "url": "https://mcp.example.com/manifest",
      "name": "manifest"
    }
  ]
}
```

---

## Build instructions for LLMs

If an LLM reads a `manifest.yaml` and determines the MCP server is not installed, it may build one following the protocol below. This section is written so an LLM can follow it end-to-end.

### Phase 1: Decide on language and location

**Language**

- Default to **TypeScript** using the official MCP SDK. This is the recommended choice: the SDK is mature, the schema tools (Zod) are strong, and MCP clients have good TypeScript support.
- Use **Python** (FastMCP) if the project is Python-first or the user prefers.

**Location**

- `<project_root>/tools/manifest-mcp/` — project-local install. Preferred when the project will be shared with others and wants the tool available automatically.
- `~/.local/share/manifest-mcp/` — user-global install. Preferred when the user wants the tool available across all their projects without per-project installation.

Ask the user which they prefer if not obvious from context.

### Phase 2: Scaffold the project

#### TypeScript

```bash
mkdir -p tools/manifest-mcp/src
cd tools/manifest-mcp
npm init -y
npm install @modelcontextprotocol/sdk zod yaml
npm install -D typescript @types/node tsx
npx tsc --init
```

Update `package.json`:

```json
{
  "name": "manifest-mcp",
  "version": "1.0.0",
  "type": "module",
  "bin": {
    "manifest-mcp": "./dist/server.js"
  },
  "scripts": {
    "build": "tsc",
    "dev": "tsx src/server.ts"
  }
}
```

Update `tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ES2022",
    "moduleResolution": "node",
    "esModuleInterop": true,
    "outDir": "dist",
    "strict": true
  },
  "include": ["src/**/*"]
}
```

#### Python

```bash
mkdir -p tools/manifest-mcp
cd tools/manifest-mcp
python -m venv .venv
source .venv/bin/activate
pip install mcp[cli] pydantic pyyaml
```

Create `pyproject.toml`:

```toml
[project]
name = "manifest-mcp"
version = "1.0.0"
dependencies = ["mcp[cli]", "pydantic", "pyyaml"]

[project.scripts]
manifest-mcp = "manifest_mcp.server:main"
```

### Phase 3: Implement the server

Structure (TypeScript example):

```
tools/manifest-mcp/
├── src/
│   ├── server.ts           # entry; registers tools
│   ├── io/
│   │   ├── read.ts         # load and cache YAML files
│   │   └── write.ts        # atomic writes with schema validation
│   ├── tools/
│   │   ├── discover.ts
│   │   ├── read_root.ts
│   │   ├── read_detail.ts
│   │   ├── read_custom_detail.ts
│   │   ├── verify_freshness.ts
│   │   ├── lookup_topic.ts
│   │   ├── lookup_query.ts
│   │   ├── lookup_symbol.ts
│   │   ├── update_focus.ts
│   │   ├── add_file.ts
│   │   ├── add_gotcha.ts
│   │   ├── add_pattern.ts
│   │   ├── add_concept.ts
│   │   ├── add_history.ts
│   │   ├── sync.ts
│   │   ├── lint.ts
│   │   └── init.ts
│   ├── schemas/
│   │   └── (Zod schemas matching the spec's JSON Schemas)
│   └── util/
│       ├── paths.ts
│       ├── freshness.ts    # compute actual values for freshness markers
│       └── ast.ts          # symbol extraction (for manifest_sync)
├── package.json
└── tsconfig.json
```

#### Implementation notes

- **Parsing:** use a YAML library that preserves comments (e.g., `yaml` npm package with the AST interface, or `ruamel.yaml` in Python). This matters so writes don't delete the self-announcing header.
- **Writes:** always write to `<file>.tmp`, validate the result against the schema, then rename atomically. Never overwrite a file in place.
- **Freshness computation:**
  - `file_count`: walk workspace, exclude per `.manifestignore`, count.
  - `tracked_dirs_hash`: sort directory listing, SHA-256 hash.
  - `symbols_count`, `index_topics_count`: count entries in respective files.
- **Focus recency:** compute from `project.updated` at read time. Do not persist elapsed-time markers back into `freshness`.
- **Caching:** cache parsed YAML in memory, keyed by path + mtime. Invalidate on mtime change.
- **Symbol extraction (`manifest_sync`):** use a language server or AST parser for each language in `stack.languages`. For TypeScript, use the TS compiler API. For Python, use `ast`. For others, fall back to regex or skip.
- **Index generation (`manifest_sync`):** walk every knowledge-layer YAML file with entries having a `topics:` field. Build the inverted index keyed by topic.

### Phase 4: Register with the MCP client

**Claude Desktop / Claude Code** — edit the client config:

```json
{
  "mcpServers": {
    "manifest": {
      "command": "node",
      "args": ["<absolute_path>/tools/manifest-mcp/dist/server.js"]
    }
  }
}
```

Restart the client.

**Cursor, Zed, or other editors** — consult their MCP config documentation. The pattern is identical: register the command that launches the server.

### Phase 5: Verify

Run a smoke test:

```bash
cd tools/manifest-mcp
npm run build
npx @modelcontextprotocol/inspector node dist/server.js
```

In the inspector, call `manifest_discover` on a workspace containing a manifest. Verify it returns the expected entries.

### Phase 6: Record the installation

Add an entry to `.manifest/history.yaml`:

```yaml
entries:
  - date: <today>
    kind: tooling
    title: installed Manifest MCP server
    why: enable typed operations on the manifest without hand-editing YAML
    impact: all manifest operations now available as MCP tools
    topics: [tooling]
```

---

## Error handling

Every tool returns either a structured success payload or a structured error:

```yaml
error:
  code: enum [not_found, validation_error, drift_detected, invariant_violation, conflict, io_error]
  message: string
  suggestion: string (actionable guidance for the LLM)
```

Specific guidance:

- `not_found` when a referenced file doesn't exist → suggest `manifest_sync` or `manifest_init`
- `validation_error` when a proposed update fails schema → include the JSON Schema error path
- `drift_detected` when a write would be based on stale state → refuse the write, return drift details, suggest `manifest_verify_freshness` then retry
- `invariant_violation` when the proposed action conflicts with an invariant → name the invariant and refuse

---

## Security considerations

- The server only operates on files under the given `workspace_root`. Path traversal (`../../etc/passwd`) is rejected.
- No tool executes arbitrary code. `manifest_sync` parses source for symbol extraction but does not run it.
- Writes are atomic and schema-validated. A malformed update cannot corrupt an existing manifest.
- The server does not fetch remote URLs by default. If an LLM asks the server to fetch the spec for bootstrap purposes, this must be an explicit opt-in configuration.

---

## Compatibility

- Spec version: 1 (this document targets manifests with `manifest: 1`)
- MCP protocol: latest stable
- MCP SDK: `@modelcontextprotocol/sdk` >= 1.0.0 (TypeScript) or `mcp` >= 1.0.0 (Python)
- Node: >= 18
- Python: >= 3.10

---

*Manifest MCP Server Specification v1.0*
*Canonical URL: `https://manifestfile.com/v1/mcp-spec.md`*
*Targets Manifest Specification v1.0*
