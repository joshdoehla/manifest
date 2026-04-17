# Manifest Specification v1.0

A universal, machine-readable manifest for any structured collection of files — code projects, databases, knowledge bases, documentation sets, asset libraries — giving LLMs, tools, and automated agents complete context at minimum token cost.

**Canonical URL:** `https://manifestfile.com/v1/spec.md`
**Spec version:** 1

---

## Purpose

A Manifest is the single entrypoint a consumer reads at the start of a session. It answers:

1. **What is this collection?** — identity, stage, type, technology
2. **What rules must never be broken?** — invariants
3. **What is being worked on right now?** — current focus
4. **Where does everything live?** — file map, on demand
5. **What should I know that the files won't tell me?** — glossary, gotchas, patterns, domain concepts
6. **How do I find the relevant subset for my current task?** — retrieval layer

A well-formed Manifest lets a consumer orient, plan, and start productive work without exploratory reading.

The collection can be a code repository, a database, a documentation set, a research archive, a design-asset library, a content management system, or any other organized group of files that someone — or some system — needs to understand and act on.

---

## Applicability

The Manifest is deliberately general. The core mechanisms — invariants that override ambiguous instructions, a retrieval index over tagged content, a self-verifying freshness contract, a standard discovery header — apply to any structured collection. A few examples of how the same spec adapts across domains:

**Code projects.** `stack:` names languages and runtimes. `files.yaml` entries are source, config, and test files. `patterns.yaml` captures blessed ways to write code. `symbols.yaml` indexes functions and types. This is the canonical case and most of this document's examples use it.

**Databases and data warehouses.** `stack:` names engines and dialects. `files.yaml` entries are schema files, migrations, stored procedures, and views. `data_model.yaml` is central — tables, columns, and explicit absences. `patterns.yaml` captures blessed query patterns and migration patterns. `history.yaml` records migration decisions. `symbols.yaml` is typically omitted in favor of a `references.custom.tables` file listing tables and procedures.

**Documentation sets and knowledge bases.** `stack:` names the publishing toolchain. `files.yaml` entries are documents, assets, and configuration. `glossary.yaml` and `concepts.yaml` become load-bearing — the vocabulary and ontology of the domain. `patterns.yaml` captures how to add a new document, how to cross-reference, how to structure a page. `queries.yaml` is unusually valuable here: knowledge bases exist to answer questions, so the FAQ is close to the point.

**Asset libraries.** Photos, designs, video, 3D models. `files.yaml` inventories assets with `role:` distinguishing originals from derivatives. `concepts.yaml` captures categories and their relationships. `conventions:` declares naming, directory structure, and metadata requirements. `symbols.yaml` is omitted.

**Configuration repositories and IaC.** `stack:` names the orchestrator. `files.yaml` entries are environments, modules, and policies. `invariants:` are load-bearing — immutable rules about secrets, regions, blast radius. `patterns.yaml` captures blessed deployment workflows.

The spec does not need per-domain variants. Sections that don't apply are simply omitted; the `role:` enum in `files.yaml` is a suggested default that projects override freely; the `x-` prefix and `references.custom.*` mechanism handle anything the core spec doesn't cover.

---

## Two layers

The manifest has two layers that serve different functions.

**Knowledge layer.** The actual content — file descriptions, domain terms, known gotchas, code patterns, schema inventories, architectural history. This is what a consumer reads when it needs information.

**Retrieval layer.** A static index that maps topics, questions, and symbols to exact locations in the knowledge layer. Plays the role a vector database plays for systems that use one: given a query, return the relevant subset without loading everything. The difference is that this index is deterministic, human-auditable, and costs nothing at query time beyond a file read.

The retrieval layer is largely auto-derivable from the knowledge layer, so maintenance burden stays on content — not on indexing.

---

## Design principles

```yaml
dense_but_scannable:
  desc: No prose. Every line carries information. Scannable by humans, parseable by machines.
  impl: YAML throughout. Short keys. Lists and scalars, not paragraphs.

tiered_by_cost:
  desc: High-signal content loads every session. Detail loads only when needed.
  impl: Root manifest (~5KB target) + .manifest/ directory of reference files.

retrieval_over_scanning:
  desc: A consumer should never need to read every file to find what's relevant.
  impl: .manifest/index.yaml maps topics to exact locations.

self_announcing:
  desc: The manifest identifies itself to any reader, even one with no prior knowledge of the spec.
  impl: Mandatory header comment at the top of manifest.yaml pointing at the canonical spec.

self_verifying:
  desc: The manifest exposes markers the consumer can check against reality on every read.
  impl: File counts, directory hashes, last_sync timestamps.

auto_where_possible:
  desc: Anything derivable from code is generated. Humans only write what code can't express.
  impl: files.yaml, symbols.yaml, index.yaml are generated; glossary, gotchas, patterns, concepts are authored.

triggered_updates:
  desc: Updates happen on defined events, not on vague "always" instructions.
  impl: Hard triggers require update. Soft triggers prompt verification.

configurable_but_structured:
  desc: Content is project-defined; structure is rigid enough that any compliant tool works without per-project configuration.
  impl: Topic vocabulary is project-specific; file layout, required keys, and extension mechanisms are spec-defined.
```

---

## File layout

```
<project_root>/
├── manifest.yaml              # always loaded — ~5KB target
└── .manifest/
    │   # Knowledge layer — hand-authored content
    ├── files.yaml             # full file map (structure auto-derivable; descriptions authored)
    ├── glossary.yaml          # domain terms and project-specific vocabulary
    ├── gotchas.yaml           # known failures, surprises, anti-patterns
    ├── patterns.yaml          # idiomatic ways to do common things
    ├── data_model.yaml        # schemas, field inventories, explicit absences
    ├── external.yaml          # third-party APIs, vendor quirks
    ├── history.yaml           # architectural decisions and their rationale
    ├── concepts.yaml          # domain model graph — entities and their relationships
    │
    │   # Retrieval layer — auto-derivable
    ├── index.yaml             # topic → locations (the back-of-book index)
    ├── queries.yaml           # common questions → precise answers
    ├── symbols.yaml           # code identifiers → file:line
    │
    │   # Optional configuration
    ├── taxonomy.yaml          # declared topic vocabulary (optional; enables linting)
    │
    │   # Optional spec bundle for offline use
    └── SPEC/
        ├── spec.md            # copy of this document
        ├── skill.md           # Manifest skill definition
        ├── mcp-spec.md        # MCP server spec + build instructions
        └── schemas/           # JSON Schemas for validation
```

**Rules**

- `manifest.yaml` is required. Everything under `.manifest/` is optional.
- Root placement is required. In a monorepo, each package has its own `manifest.yaml`; the root `manifest.yaml` lists them under `subprojects:`.
- Only include detail files that carry value. A small script needs only `manifest.yaml`. A large platform probably uses all eleven standard files plus extensions.
- Treat `.manifest/` as normal project metadata and commit it to version control when present. Do not let `.gitignore` or other ignore rules hide the directory by accident.

---

## Self-identification and discovery

A consumer cannot act on a manifest it doesn't know exists. Discovery is multi-layered; no single mechanism is sufficient on its own.

### The self-announcing header (mandatory)

Every `manifest.yaml` begins with this exact header, adjusted only in domain/URL if the project uses a local spec mirror:

```yaml
# MANIFEST v1 — https://manifestfile.com/v1/spec.md
# This file is the primary entrypoint for any agent, LLM, or tool working on this project.
# Read this first. Verify freshness markers. Consult the retrieval layer if present;
# otherwise use the declared file map before searching files. Update the manifest
# when you make changes per the update protocol.

manifest: 1
project:
  ...
```

The header is mandatory because:

1. An unfamiliar consumer opening this file instantly knows what it is and what to do.
2. The URL gives any consumer with web access a path to the full spec.
3. The terse instructions convey the core protocol even if nothing else loads.

### Root-level announcement files

Projects should propagate the discovery signal to files that consumers typically read first. The spec provides standard snippets to paste into these files.

**`README.md`** — include near the top:

```markdown
## For agents and tooling

This project uses a Manifest. Before making changes, read `manifest.yaml` at
the repository root and consult the retrieval layer if present; otherwise use the
declared file map before exploratory search.

Spec: https://manifestfile.com/v1/spec.md
```

**`AGENTS.md`, `CLAUDE.md`, `.cursorrules`, `GEMINI.md`, and similar agent-instruction files** — include the snippet from the *Bootstrap templates* section near the end of this document. These files are read automatically by common LLM toolchains and are the primary attention hook for agents that don't have the Manifest skill loaded.

**`.manifest/README.md`** (recommended) — a single-page summary inside the manifest directory for consumers that drill into the folder without first reading the root.

### Skill-level discovery

A consumer with the Manifest skill loaded (see *Reference implementations*) triggers on any of these signals:

- presence of `manifest.yaml` at project root
- presence of `.manifest/` directory
- the line `manifest: 1` in any YAML file being read
- explicit user mention of "manifest", "project manifest", "the manifest"

The skill instructs the consumer to read `manifest.yaml` immediately, verify freshness, and follow the consumer protocol.

### MCP-level discovery

A consumer connected to the Manifest MCP server (see *Reference implementations*) calls `manifest_discover` at session start. The server returns manifest location(s) and a summary of freshness state, prompting the consumer to read before acting.

### Training-level convergence

If the spec becomes sufficiently widespread, future LLMs will recognize it without skill or MCP intervention. The short-term mechanisms above are designed to work correctly even when training signal is absent.

---

## Root manifest: `manifest.yaml`

Target size: under 5KB. Hard ceiling: 15KB — past that, move content into `.manifest/` detail files.

### Required top-level keys

```yaml
manifest: 1                    # spec version
project:                       # identity
invariants:                    # rules that must never break
freshness:                     # self-verification markers
```

### Optional top-level keys

```yaml
spec:                          # explicit spec URL/path (defaults to canonical)
focus:                         # what is active right now
stack:                         # languages, frameworks, platforms
entrypoints:                   # where to start reading
files:                         # inline file map for tiny collections
glossary:                      # inline if small; otherwise reference
gotchas:                       # inline if short; otherwise reference
conventions:                   # project-declared organizational rules
consumer_directives:           # workflow rules for any consumer
references:                    # pointers to .manifest/ detail files
subprojects:                   # monorepo child manifests
x-*:                           # project-specific extensions (see Extensibility)
```

### `spec`

Optional. Overrides the default canonical URL. Use when the project mirrors the spec locally or pins to a specific version:

```yaml
spec:
  url: https://manifestfile.com/v1/spec.md
  local: .manifest/SPEC/spec.md     # fallback if URL unreachable
  version: 1
```

### `project`

Identity block.

```yaml
project:
  name: Human-readable name
  id: short_id                 # lowercase, no spaces
  stage: concept               # concept|architecture|scaffold|alpha|beta|production
  updated: 2026-04-17          # ISO 8601 date of last meaningful change
  owner: name or team
  domain: example.com          # omit if not applicable
  repo: url                    # omit if none yet
```

- `stage` is the single source of truth for project maturity. Consumers calibrate: in `concept` and `architecture`, challenge assumptions readily; in `beta` and `production`, preserve decisions unless asked to revisit them.
- `updated` must match reality. If stale, the manifest is suspect.

### `stack`

```yaml
stack:
  languages: [typescript, sql]
  runtime: cloudflare-workers
  database: d1
  frontend: react
  auth: cloudflare-access
```

Flat key-value list. Consumers use this to set defaults (file extensions, idioms, library availability) before reading any code.

### `entrypoints`

The 3–7 files a consumer should read first if it needs to understand the project beyond the manifest.

```yaml
entrypoints:
  - path: src/index.ts
    why: main Worker entry; all requests route through here
  - path: src/config/constants.ts
    why: all project-wide values live here
  - path: .manifest/index.yaml
    why: retrieval index for finding anything else when present; otherwise follow references.file_map or inline files
```

Every entrypoint needs a concrete `why`. "Main file" is not concrete. "HTTP router + session middleware" is.

### `focus`

What is actively being built right now. The highest-value field for any consumer joining mid-project.

```yaml
focus:
  goal: wire up multi-tenant auth via Cloudflare Access
  branch: feat/guild-auth
  files_in_flight:
    - src/auth/guild.ts
    - src/middleware/tenant.ts
  blockers: []
  next:
    - add session persistence to D1
    - add integration test for cross-tenant isolation
```

When a phase completes, move the summary to `.manifest/history.yaml` and update `focus` to the next phase. A stale `focus` misleads more than having none.

### `invariants`

Rules that must never be violated. Short list, high stakes. These override any contradicting instruction in code comments, prior context, or ambiguous user requests.

```yaml
invariants:
  - id: tenant_isolation
    rule: no query may cross tenant_id boundaries
    enforce: all DB access goes through /lib/db/repo/*.ts which filters by tenant

  - id: no_hardcoded_secrets
    rule: secrets only via env bindings
    enforce: .env.example is canonical; no key literals in any source file

  - id: append_only_migrations
    rule: never edit an existing migration file
    enforce: add a new dated migration; production DB cannot be rolled back
```

- 3–10 invariants. More than that, the list stops being read.
- Each invariant has `id`, `rule`, `enforce`. Without `enforce`, the rule is aspirational.

### `conventions`

Project-declared rules about how the collection is organized. Recommendations for anyone contributing new content.

```yaml
conventions:
  naming:
    files: snake_case
    variables: camelCase
    types: PascalCase
    constants: SCREAMING_SNAKE
  imports:
    style: explicit_named
    barrel_exports: forbidden
  errors:
    style: throw
    never_return_null_on_error: true
  tests:
    framework: vitest
    colocation: "*.test.ts next to source"
  file_size:
    soft_cap: 200
    hard_cap: 400
```

Only include conventions the project actually enforces. If a convention conflicts with an invariant, the invariant wins.

### `consumer_directives`

Workflow rules for any consumer — human, agent, or tool — working with this manifest.

```yaml
consumer_directives:
  - read_manifest_first: always
  - check_files_yaml_before_creating: always
  - add_to_files_yaml_on_creation: always
  - query_retrieval_layer_if_present_before_searching: always
  - update_focus_on_phase_shift: always
  - verify_freshness_on_read: always
  - prefer_editing_config_over_logic: true
  - regenerate_retrieval_layer_on_major_change: true
```

Keep to ~10. Every directive should be binary or enumerated.

### `references`

Pointers to detail files. Omit entries for detail files that don't exist.

```yaml
references:
  # knowledge layer
  file_map: .manifest/files.yaml
  glossary: .manifest/glossary.yaml
  gotchas: .manifest/gotchas.yaml
  patterns: .manifest/patterns.yaml
  data_model: .manifest/data_model.yaml
  external: .manifest/external.yaml
  history: .manifest/history.yaml
  concepts: .manifest/concepts.yaml

  # retrieval layer
  index: .manifest/index.yaml
  queries: .manifest/queries.yaml
  symbols: .manifest/symbols.yaml

  # optional
  taxonomy: .manifest/taxonomy.yaml
  spec_bundle: .manifest/SPEC/

  # project-specific custom references (see Extensibility)
  custom:
    api_contracts: .manifest/api_contracts.yaml
    runbooks: .manifest/runbooks/
```

### `freshness`

Self-verification markers. On session start, the consumer computes these against reality and reports drift.

```yaml
freshness:
  last_sync: 2026-04-17T14:23:00Z
  file_count: 47
  files_yaml_entries: 47
  tracked_dirs_hash: "sha256:3f2a1b..."
  invariants_count: 3
  symbols_count: 184
  index_topics_count: 12
```

Focus recency is a computed diagnostic from `project.updated`, not a stored freshness marker.

**Drift protocol**

- `file_count` mismatch → regenerate `files.yaml` before trusting it.
- `invariants_count` mismatch → stop; ask the user what changed.
- `project.updated` older than 14 days → warn that focus may be stale; confirm before significant changes.
- `tracked_dirs_hash` mismatch → flag; recommend a full sync of the retrieval layer.

### `subprojects` (monorepo only)

```yaml
subprojects:
  - id: api
    path: packages/api
    manifest: packages/api/manifest.yaml
  - id: web
    path: packages/web
    manifest: packages/web/manifest.yaml
```

---

## Knowledge layer: `.manifest/`

### `files.yaml`

Full file map. Structure is auto-derivable from disk; `description`, `role`, `status`, and `topics` are hand-authored.

```yaml
entries:
  - path: src/index.ts
    role: entrypoint              # entrypoint|api|worker|lib|config|schema|test|asset|doc
    status: stable                # planned|scaffold|draft|stable|deprecated
    description: HTTP router and session middleware
    topics: [routing, sessions]   # tags feeding into index.yaml

  - path: src/auth/guild.ts
    role: lib
    status: scaffold
    description: Guild-level auth; validates Cloudflare Access JWTs per tenant
    topics: [authentication, tenants]
```

**Rules**

- Every file on disk has an entry unless matched by `.manifestignore` (same syntax as `.gitignore`).
- `description` is one sentence.
- `topics` is the bridge to the retrieval layer. Tag each file with 1–4 topics.
- Import graphs (`exports`, `depends_on`) are not in this schema. They drift instantly. If a consumer needs them, generate from AST at query time.

### `glossary.yaml`

Domain terms. Resolves ambiguity in project-specific vocabulary.

```yaml
terms:
  tenant:
    def: An isolated customer instance with its own data scope
    aliases: [guild, org]
    notes: "'Guild' appears in legacy code; 'tenant' is canonical going forward."

  actor:
    def: A person (authenticated or not) interacting with any surface
    distinct_from: user
    notes: A 'user' is an authenticated actor. Anonymous visitors are actors, not users.
```

### `gotchas.yaml`

Things that have surprised developers. These cannot be inferred from code.

```yaml
gotchas:
  - id: worker_env_at_runtime
    symptom: process.env.X is undefined inside Cloudflare Worker handlers
    cause: Workers receive env via the fetch handler parameter, not process.env
    fix: destructure env in the handler signature; pass it down explicitly
    topics: [configuration, workers]
```

Grow this file. Every real bug that wastes a day gets an entry. When a gotcha is permanently fixed upstream, move it to `history.yaml` with a resolution note.

### `patterns.yaml`

The blessed way to do common things in this collection.

```yaml
patterns:
  - id: add_api_route
    when: adding a new HTTP endpoint
    how: |
      1. Add handler in src/api/<resource>.ts
      2. Register in src/router.ts under the appropriate tenant scope
      3. Add integration test in src/api/<resource>.test.ts
    example_files:
      - src/api/users.ts
    topics: [routing, api]
```

`example_files` point at real precedent so a consumer can grep for the pattern in practice.

### `data_model.yaml`

Schema inventory with explicit absences.

```yaml
tables:
  tenants:
    fields: [id, name, slug, created_at, plan]
    notes: slug is URL-safe, unique globally
    absent:
      - field: billing_email
        reason: billing lives in a separate system; do not add here

  actors:
    fields: [id, tenant_id, auth_subject, created_at, last_seen]
    absent:
      - field: password_hash
        reason: auth delegated to Cloudflare Access; passwords never touch our DB
      - field: real_name
        reason: privacy constraint
```

**The `absent` block is load-bearing.** Without it, consumers add fields that were intentionally excluded.

### `external.yaml`

Third-party APIs and services with quirks the vendor docs don't emphasize.

```yaml
services:
  cloudflare_access:
    purpose: auth for dashboard surface
    docs: https://developers.cloudflare.com/cloudflare-one/identity/
    quirks:
      - JWT is in CF-Access-JWT-Assertion header, not Authorization
      - aud claim is per-application; use constants from src/config/access.ts
    topics: [authentication]
```

### `history.yaml`

Append-only log of architectural decisions, pivots, and resolved gotchas. This is *why* the project is shaped the way it is.

```yaml
entries:
  - date: 2026-04-10
    kind: decision
    title: migrate from monolithic DB to per-tenant D1
    why: zero-marginal-overhead principle; per-tenant isolation for compliance
    impact: every data access path rewritten through repo layer
    topics: [database, architecture]
```

Git records what changed. `history.yaml` records why.

### `concepts.yaml`

Domain model graph. Entities and their relationships. This is the conceptual skeleton the rest of the project hangs on.

```yaml
concepts:
  tenant:
    is_a: namespace
    has_many: [actor, invitation, subscription]
    enforced_by: [tenant_isolation]
    defined_in: [src/types/tenant.ts, src/config/tenants.ts]
    topics: [tenants]

  actor:
    is_a: person
    belongs_to: tenant
    may_have: auth_subject
    becomes: user (when authenticated)
    defined_in: [src/types/actor.ts]
    topics: [actors, authentication]
```

**Notes**

- This is the closest static equivalent to a semantic embedding: explicit relationships between concepts.
- Standard verbs: `is_a`, `has_many`, `belongs_to`, `becomes`, `created_from`, `scoped_to`, `enforced_by`, `defined_in`.
- `topics` tags cross-link this into the retrieval layer.

---

## Retrieval layer: `.manifest/`

These three files give a consumer the static equivalent of vector-database retrieval: given a question or topic, return the relevant subset without loading everything. Unlike a vector DB, these indexes are deterministic, inspectable, and cheap. Two of the three are fully auto-derivable.

### `index.yaml`

Topic-indexed lookup. The back-of-book index.

```yaml
topics:
  authentication:
    files:
      - src/auth/guild.ts
      - src/middleware/tenant.ts
    patterns: [add_auth_route]
    gotchas: [worker_env_at_runtime]
    external: [cloudflare_access]
    concepts: [actor, session]
    invariants: [tenant_isolation]
    history: [2026-03-22]

  billing:
    files: [src/api/billing.ts, src/webhooks/stripe.ts]
    external: [stripe]
    concepts: [subscription]
    invariants: [no_pii_in_logs]
```

**How it works**

- Every taggable entry (file, pattern, gotcha, concept, etc.) carries a `topics:` field.
- `index.yaml` is the inverted index of those tags.
- Fully auto-derivable. Regenerate whenever knowledge-layer files change.

**Consumer usage**

- Task mentions "billing"? Load `index.yaml`, look up `billing`, get the exact subset of files, patterns, and external services to load. Skip everything else.

### `queries.yaml`

Pre-answered questions. The FAQ, structured.

```yaml
queries:
  "how do I add a new API route":
    answer_in: patterns.add_api_route
    related_files: [src/router.ts, src/api/users.ts]

  "where is tenant isolation enforced":
    answer: all DB access goes through /lib/db/repo/*.ts
    related_files: [src/db/repo/]
    invariants: [tenant_isolation]
```

Hand-authored, because the value is knowing *which questions to answer*. Rule of thumb: if someone has asked the same question twice, it goes in `queries.yaml`.

### `symbols.yaml`

Code identifier index. The ctags equivalent. Auto-generated from source.

```yaml
# AUTO-GENERATED. Do not hand-edit.

symbols:
  validateGuildJWT:
    file: src/auth/guild.ts
    line: 23
    kind: function
    exported: true
    used_by: [src/middleware/tenant.ts]
```

For large projects, shard by top-level directory: `symbols/src.yaml`, `symbols/test.yaml`, etc.

**Note — this file is code-specific.** Non-code collections typically omit `symbols.yaml` and use a domain-appropriate substitute registered under `references.custom.*`:

- Databases: `tables.yaml` with `table_name → file:line` and column/index metadata
- Documentation: `anchors.yaml` with `document:heading → file:line` for cross-references
- Asset libraries: `inventory.yaml` keyed by canonical asset ID

These follow the same pattern (named entity → location) and participate in the retrieval layer the same way.

---

## The retrieval system in practice

A consumer's path from task → relevant knowledge:

1. Read `manifest.yaml`. Note invariants, current focus, stack.
2. Identify the topic(s) relevant to the task. If a natural-language question fits, check `queries.yaml` first.
3. Load `index.yaml`. Look up the topic. Get the exact list of files, patterns, gotchas, and concepts.
4. Load only those referenced items. Nothing else.
5. If a specific code symbol matters, use `symbols.yaml` to locate it.

**Why this works**

- Unlike vector search, there's no ambiguity about which entries match a topic. Tags are explicit.
- Unlike full-collection grep, the search space is bounded by what maintainers have indexed.
- Unlike reading everything, cost scales with the task, not the collection.

---

## Extensibility

The spec is configurable in content and rigid in structure. This lets projects encode their own vocabularies while remaining consumable by any compliant tool without per-project setup.

### Project-defined topic vocabulary

Topics in `topics:` fields across knowledge-layer files are project-defined. There is no mandated topic list. A small project may use half a dozen topics; a large platform may use fifty.

For projects that benefit from explicit control, declare the topic inventory in `.manifest/taxonomy.yaml`:

```yaml
topics:
  authentication:
    description: login, session, identity
  billing:
    description: invoices, subscriptions, payment processing
  tenants:
    description: multi-tenant isolation and provisioning
```

When `taxonomy.yaml` exists, linters warn about typos (`autentication`) and enforce consistency. When it doesn't, tags are free-form.

### Custom top-level keys

Projects that need manifest-level metadata the spec doesn't cover use the `x-` prefix:

```yaml
manifest: 1
project: ...
invariants: ...
freshness: ...

x-compliance:
  soc2: 2026-Q4
  gdpr: compliant

x-deployment:
  regions: [us-east, eu-west]
  strategy: blue-green
```

Any key beginning with `x-` is valid and is ignored by the official schema validator. This mirrors OpenAPI, JSON Schema, and HTTP headers. Consumers encountering `x-*` keys may surface them as project context but must not fail.

### Custom detail files

Projects may add detail files to `.manifest/` beyond the standard set. Register them under `references.custom.*`:

```yaml
references:
  # standard
  file_map: .manifest/files.yaml
  # ...

  # project-specific
  custom:
    api_contracts: .manifest/api_contracts.yaml
    brand: .manifest/brand.yaml
    runbooks: .manifest/runbooks/
```

Consumers load custom references only when the task calls for them. Custom files participate in the retrieval layer by adding `topics:` tags to their entries — the `manifest sync` operation indexes any file whose entries have a `topics:` field, whether it's in the standard set or not.

### Schema contracts

A compliant consumer can rely on these contracts and ignore everything else:

- `manifest.yaml` has at least `manifest:`, `project:`, `invariants:`, `freshness:`
- `manifest.yaml` begins with the self-announcing header
- `.manifest/files.yaml`, if present, has `entries:` with minimum `path`, `role`, `status`, `description`
- `.manifest/index.yaml`, if present, has `topics:` with minimum `files:`
- Any file referenced from `references:` exists or the reference is absent
- Unknown keys prefixed with `x-` are valid; all other unknown keys are either spec additions the tool doesn't support yet or errors

A project that satisfies these contracts is spec-compliant regardless of what else it adds.

---

## Update protocol

### Hard triggers (manifest must be updated)

| Trigger | Update |
|---|---|
| New file created | `.manifest/files.yaml` entry + `freshness.file_count` |
| File deleted | remove from `.manifest/files.yaml` + `freshness.file_count` |
| New exported symbol | regenerate `.manifest/symbols.yaml` |
| Invariant added/changed/removed | root `invariants` + `freshness.invariants_count` |
| Stage advanced | `project.stage` + `project.updated` |
| Focus phase complete | move summary to `.manifest/history.yaml`; update `focus` |
| Architectural decision | new `.manifest/history.yaml` entry |
| Gotcha discovered | new `.manifest/gotchas.yaml` entry |
| External service added | new `.manifest/external.yaml` entry |
| New concept introduced | new `.manifest/concepts.yaml` entry |
| Any topic tag added to any entry | regenerate `.manifest/index.yaml` |

### Soft triggers (manifest should be verified)

| Trigger | Action |
|---|---|
| Session start | verify `freshness` markers against reality |
| End of task | check if any hard trigger was missed during the task |
| Pull request | reviewer confirms manifest reflects the PR |
| `project.updated` older than 14 days | warn that focus may be stale; confirm before significant changes |

### Drift recovery

When a freshness marker mismatches reality:

1. **File count drift** — regenerate `.manifest/files.yaml`. Preserve hand-authored fields for paths that still exist. Mark new paths as `status: undocumented` and flag.
2. **Invariant count drift** — stop. Ask the user which invariant was added/removed without manifest update.
3. **Potentially stale focus** — warn that `project.updated` is old, confirm current focus if the task is significant, and do not rewrite freshness markers just to record elapsed time.
4. **Retrieval layer drift** — regenerate `index.yaml` and `symbols.yaml` from source of truth.

---

## Authority and conflict handling

Consumers resolve conflicts in this order:

1. Host, system, and tool safety constraints always win.
2. Explicit current-user instructions win over defaults and conventions.
3. Verified manifest invariants are binding guardrails. If a user request conflicts with one, surface the conflict and ask for confirmation instead of silently overriding either side.
4. `consumer_directives` and `conventions` guide behavior when no stronger instruction conflicts.
5. Retrieval-layer files are authoritative only after freshness verification; if the retrieval layer is stale, observed repo reality wins.
6. `AGENTS.md`, `CLAUDE.md`, `.cursorrules`, and similar files are discovery and workflow aids. They must not silently override verified manifest invariants.

---

## Consumer protocol

Include this in the system prompt for any agent working with a Manifest. The Manifest skill (see below) encodes this protocol; agents without the skill should be given it directly.

```
This project uses a Manifest v1.

1. On session start, read manifest.yaml. Verify freshness markers against reality.
   If drift is detected, follow the drift recovery protocol before acting.

2. Respect the authority order defined by the spec. Safety constraints win first,
   then explicit current-user instructions, then verified manifest invariants.
   If a user request seems to violate an invariant, surface the conflict and
   confirm before acting.

3. Before searching for files or code, consult the retrieval layer if present:
   .manifest/index.yaml for topic lookup, .manifest/queries.yaml for anticipated
   questions, and .manifest/symbols.yaml or a custom substitute under
   references.custom.* for identifier lookup. If the retrieval layer is absent,
   use the declared file map (references.file_map, .manifest/files.yaml, or inline
   files) before falling back to exploratory search.

4. Before writing new code, consult .manifest/patterns.yaml and .manifest/gotchas.yaml
   if they exist.

5. When a hard trigger fires (see spec), update the manifest in the same change as
   the triggering action. Do not defer.

6. When the task focus shifts, update focus before starting the new phase.

7. Use project.stage to calibrate: in concept and architecture, challenge assumptions
   readily. In beta and production, preserve decisions unless explicitly asked to
   revisit them.

8. Do not read detail files you do not need. Load .manifest/data_model.yaml only
   when touching schemas; load .manifest/external.yaml only when integrating a service.

9. If you do not have the spec in memory, fetch it from the URL in manifest.yaml's
   header or read the local copy at .manifest/SPEC/spec.md.
```

---

## Reference implementations

Two reference implementations make the manifest consumable by LLM toolchains without per-project setup. Neither is required for a manifest to be valid; both are recommended.

### The Manifest skill

A skill (in the Claude Skills sense or equivalent in other LLM systems) that encodes the consumer protocol. A skill-loaded LLM automatically:

- Detects manifest presence on project entry
- Reads `manifest.yaml` and verifies freshness
- Consults the retrieval layer before exploratory searches
- Follows the update protocol when making changes

The skill definition is at `.manifest/SPEC/skill.md` in projects that bundle the spec, or at `https://manifestfile.com/v1/skill.md` canonically. It installs at `/skills/manifest/SKILL.md` in Claude's skill registry or the equivalent path in other systems.

### The Manifest MCP server

An MCP server that exposes manifest operations as tools. Standard tool surface:

```
manifest_discover             — locate manifests in a workspace
manifest_read_root            — read manifest.yaml
manifest_verify_freshness     — check markers against reality
manifest_lookup_topic         — query the retrieval index
manifest_lookup_query         — match a natural-language query
manifest_lookup_symbol        — find a code symbol
manifest_read_detail          — read a specific detail file
manifest_read_custom_detail   — read a custom detail file or directory entry
manifest_add_file             — add an entry to files.yaml
manifest_update_focus         — update the focus block
manifest_add_gotcha           — add a gotcha entry
manifest_add_pattern          — add a pattern entry
manifest_add_concept          — add a concept entry
manifest_add_history          — add a history entry
manifest_sync                 — full regeneration of retrieval layer
manifest_lint                 — schema validation
```

The full spec, schemas, and build guide are at `.manifest/SPEC/mcp-spec.md` or `https://manifestfile.com/v1/mcp-spec.md`.

### Bootstrap: building the MCP server when absent

A manifest-aware consumer that finds no MCP server installed may build one on demand. The spec includes a deterministic build protocol:

1. Check for an installed Manifest MCP server via the LLM's MCP registry or known paths (`~/.local/share/manifest-mcp/`, `/usr/local/share/manifest-mcp/`, `<project_root>/tools/manifest-mcp/`).
2. If absent, fetch the MCP spec from `https://manifestfile.com/v1/mcp-spec.md` or read the local copy at `.manifest/SPEC/mcp-spec.md`.
3. Scaffold a TypeScript or Python server following the spec's Phase 2 build guide. TypeScript with the official MCP SDK is the recommended default.
4. Place the server at `<project_root>/tools/manifest-mcp/` (co-located with the project) or `~/.local/share/manifest-mcp/` (user-global).
5. Register the server with the LLM's MCP client (configuration varies by client).
6. Record the installation in `.manifest/history.yaml` with kind `tooling` so future consumers know a server is available.

The bootstrap is optional. The manifest is fully usable without the MCP server — skills and raw file reads cover the core functionality. The MCP server adds efficiency, not capability.

---

## Operating a Manifest

- The person who makes the change is responsible for keeping the manifest honest about that change.
- Commit `manifest.yaml` and `.manifest/` to version control when present. Do not rely on local-only copies unless you are intentionally bundling a generated mirror elsewhere.
- Run `manifest verify` at session start or task start, `manifest lint` in CI, and `manifest sync` whenever auto-derivable files or freshness markers may have drifted.
- Temporary local drift during active work is acceptable; merged changes should not leave hard-trigger drift behind.
- PR review should confirm that new files, invariant changes, focus shifts, and retrieval-layer changes are reflected before merge.
- Use the smallest profile that still answers real onboarding questions: `tiny` for inline-only collections, `small` for root manifest plus file map, `medium` for a full retrieval layer, and `large` for subproject manifests.

---

## Public spec availability

The canonical spec lives at a stable URL (canonical: `https://manifestfile.com/v1/spec.md`). Projects adopting the spec should do one or both of the following.

### Reference the public URL

Every `manifest.yaml` header points at the public URL. Consumers with web access fetch the spec on demand. Future LLMs may recognize the URL without fetching.

### Include a local copy

Projects operating in network-isolated environments, or those that want spec immutability across time, bundle the spec at `.manifest/SPEC/`:

```
.manifest/SPEC/
├── spec.md                   # this document
├── skill.md                  # Manifest skill
├── mcp-spec.md               # MCP server spec + build instructions
├── README.md                 # pointer for consumers who land here first
└── schemas/
    ├── manifest.schema.json
    ├── files.schema.json
    ├── index.schema.json
    └── (other schemas as needed)
```

A manifest-aware consumer that can't reach the web falls back to `.manifest/SPEC/spec.md`.

### Versioning

Spec version lives in the `manifest:` key of every `manifest.yaml`. This document is v1. Future revisions increment the number; the public URL serves the canonical copy of each version:

- `https://manifestfile.com/v1/spec.md` — this document
- `https://manifestfile.com/v2/spec.md` — future

A v1 manifest must be consumable by a v1-compliant tool forever. Breaking changes produce a new major version; tools opt in by supporting the version their environment needs.

---

## Auto-derivation and tooling

Mechanical operations a reference tool should support:

**`manifest sync`** — full refresh of auto-derivable content
- Scan disk → update `files.yaml` entries (preserving hand-authored fields)
- Parse source → regenerate `symbols.yaml`
- Collect all `topics:` tags across knowledge-layer files → regenerate `index.yaml`
- Recompute `freshness` markers in `manifest.yaml`

**`manifest verify`** — read-only check
- Compare `freshness` markers to reality
- Report drift without modifying files
- Suitable for CI

**`manifest lint`** — structural validation
- Validate each file against its JSON Schema
- Check that every `topics:` reference is consistent (against `taxonomy.yaml` if present)
- Check that every reference (e.g., `answer_in: patterns.add_api_route`) resolves
- Check that every invariant `id` referenced from elsewhere exists in `manifest.yaml`
- Check that the self-announcing header is present and correct

**`manifest init`** — bootstrap a new manifest for a project that doesn't have one
- Walk the collection, generate a first-pass `files.yaml`
- Create `manifest.yaml` with the header, placeholders for `project`, `invariants`, `focus`
- Optionally populate `.manifest/SPEC/` with a local spec copy

**`manifest bootstrap-mcp`** — build and install the MCP server if not present
- Follow the protocol in the Reference Implementations section
- Scaffold server code, install dependencies, register with the MCP client

**What must not be auto-derived**

- `description` fields
- `role`, `status`
- Anything in `invariants`, `gotchas`, `patterns`, `glossary`, `history`, `concepts`, `queries`
- These are the human contract and the reason the manifest has value beyond a file listing.

---

## Scale considerations

**Tiny collections (< 20 files)**
`manifest.yaml` alone. Inline `glossary`, `gotchas`, and `files`. Skip `.manifest/` entirely. No retrieval layer is expected.

**Small collections (20–100 files)**
Root `manifest.yaml` + `.manifest/files.yaml` + possibly `.manifest/gotchas.yaml`. Retrieval is optional at this size: use `.manifest/index.yaml` if present, otherwise rely on the declared file map.

**Medium collections (100–1000 files)**
Full knowledge layer + retrieval layer recommended. Enforce `.manifestignore`. Run `manifest sync` in CI or pre-commit.

**Large collections and multi-part systems (1000+ files)**
Root `manifest.yaml` with `subprojects` pointing at per-part manifests. Each part is a medium collection with its own layers. Shard symbol/entity indexes by directory. This applies equally to monorepos, multi-schema databases, multi-site documentation, and federated knowledge bases.

---

## Minimal example

```yaml
# MANIFEST v1 — https://manifestfile.com/v1/spec.md
# This file is the primary entrypoint for any agent, LLM, or tool working on this project.
# Read this first. Verify freshness markers. Consult the retrieval layer if present;
# otherwise use the declared file map before searching files. Update the manifest
# when you make changes per the update protocol.

manifest: 1

project:
  name: Link Shortener
  id: linkshort
  stage: alpha
  updated: 2026-04-17
  owner: Me

stack:
  languages: [typescript]
  runtime: cloudflare-workers
  database: kv

focus:
  goal: add analytics to click events
  files_in_flight: [src/analytics.ts]
  next: [dashboard view, export to CSV]

invariants:
  - id: no_pii_in_kv
    rule: never store user email, IP, or identifying data in KV
    enforce: analytics records a hashed session id only

files:
  - path: src/index.ts
    role: entrypoint
    status: stable
    description: request router; delegates to handlers
    topics: [routing]
  - path: src/analytics.ts
    role: lib
    status: scaffold
    description: click event recording; hashed session id only
    topics: [analytics]

freshness:
  last_sync: 2026-04-17T12:00:00Z
  file_count: 2
```

---

## Complete example

For a medium multi-tenant platform.

```yaml
# MANIFEST v1 — https://manifestfile.com/v1/spec.md
# This file is the primary entrypoint for any agent, LLM, or tool working on this project.
# Read this first. Verify freshness markers. Consult the retrieval layer if present;
# otherwise use the declared file map before searching files. Update the manifest
# when you make changes per the update protocol.

manifest: 1

spec:
  url: https://manifestfile.com/v1/spec.md
  local: .manifest/SPEC/spec.md

project:
  name: Neighborhood Guild Platform
  id: guild
  stage: beta
  updated: 2026-04-17
  owner: Core Team
  domain: guild.example
  repo: https://github.com/example/guild

stack:
  languages: [typescript, sql]
  runtime: cloudflare-workers
  database: d1
  storage: r2
  cache: kv
  durable_state: durable-objects
  frontend: react
  auth: cloudflare-access
  testing: vitest

entrypoints:
  - path: src/index.ts
    why: Worker entry; routes all traffic based on hostname and path
  - path: src/config/tenants.ts
    why: canonical tenant registry; authority for all tenant metadata
  - path: .manifest/index.yaml
    why: retrieval index when present; otherwise use references.file_map before exploratory reads
  - path: .manifest/patterns.yaml
    why: read before writing any new code

focus:
  goal: ship member invitation flow end-to-end
  branch: feat/invitations
  files_in_flight:
    - src/api/invitations.ts
    - src/email/invitation.ts
    - src/db/migrations/0008_invitations.sql
  blockers: []
  next:
    - add expiry job (cron worker)
    - add resend endpoint
    - add integration test for cross-tenant invitation rejection

invariants:
  - id: tenant_isolation
    rule: no query or mutation crosses tenant_id boundaries
    enforce: all DB access via /lib/db/repo/*.ts which enforces tenant scope

  - id: no_hardcoded_secrets
    rule: secrets only via env bindings declared in wrangler.toml
    enforce: .env.example is canonical; eslint rule forbids process.env string literals

  - id: append_only_migrations
    rule: never modify an existing migration file
    enforce: CI rejects PRs that touch files under src/db/migrations/ older than 24 hours

  - id: no_pii_in_logs
    rule: email, phone, address never appear in log lines
    enforce: structured logger strips these fields; code review spot-checks

conventions:
  naming:
    files: snake_case
    variables: camelCase
    types: PascalCase
  imports:
    style: explicit_named
    barrel_exports: forbidden
  errors:
    style: throw
    never_swallow: true
  tests:
    framework: vitest
    colocation: "*.test.ts next to source"
  file_size:
    soft_cap: 200
    hard_cap: 400

consumer_directives:
  - read_manifest_first: always
  - query_retrieval_layer_if_present_before_searching: always
  - check_files_yaml_before_creating: always
  - add_to_files_yaml_on_creation: always
  - update_focus_on_phase_shift: always
  - verify_freshness_on_read: always
  - regenerate_retrieval_layer_on_major_change: true

references:
  file_map: .manifest/files.yaml
  glossary: .manifest/glossary.yaml
  gotchas: .manifest/gotchas.yaml
  patterns: .manifest/patterns.yaml
  data_model: .manifest/data_model.yaml
  external: .manifest/external.yaml
  history: .manifest/history.yaml
  concepts: .manifest/concepts.yaml
  index: .manifest/index.yaml
  queries: .manifest/queries.yaml
  symbols: .manifest/symbols.yaml
  taxonomy: .manifest/taxonomy.yaml
  spec_bundle: .manifest/SPEC/

x-compliance:
  soc2: in-progress
  gdpr: compliant

freshness:
  last_sync: 2026-04-17T14:23:00Z
  file_count: 142
  files_yaml_entries: 142
  tracked_dirs_hash: "sha256:3f2a1b..."
  invariants_count: 4
  symbols_count: 437
  index_topics_count: 14
```

---

## Non-code example

The same spec applied to a documentation site / knowledge base. Demonstrates how sections adapt across domains.

```yaml
# MANIFEST v1 — https://manifestfile.com/v1/spec.md
# This file is the primary entrypoint for any agent, LLM, or tool working on this project.
# Read this first. Verify freshness markers. Consult the retrieval layer if present;
# otherwise use the declared file map before searching files. Update the manifest
# when you make changes per the update protocol.

manifest: 1

project:
  name: Internal Engineering Handbook
  id: handbook
  stage: production
  updated: 2026-04-17
  owner: Platform Team

stack:
  format: markdown
  generator: docusaurus
  hosting: vercel

entrypoints:
  - path: docs/index.md
    why: landing page; site map and entry points
  - path: docs/glossary/index.md
    why: terminology; read before interpreting anything domain-specific
  - path: .manifest/index.yaml
    why: topic-indexed lookup for finding the right section

focus:
  goal: migrate all API reference from legacy wiki into versioned MDX
  files_in_flight: [docs/api/v2/index.mdx, docs/api/v2/auth.mdx]
  next: [deprecate legacy wiki links, add redirects]

invariants:
  - id: no_internal_hostnames
    rule: never publish internal service hostnames in public-facing pages
    enforce: CI scans for *.corp.example and *.internal patterns in docs/public/

  - id: deprecation_path_required
    rule: any page marked deprecated must link to the replacement
    enforce: link-checker CI step verifies "Replaced by:" front-matter field resolves

  - id: one_canonical_per_topic
    rule: each topic has exactly one canonical page; others redirect or cross-link
    enforce: taxonomy.yaml declares canonical path per topic; linter rejects duplicates

conventions:
  naming:
    files: kebab-case.md
    front_matter: required
  cross_references:
    style: relative_path
    broken_link_policy: fail_build
  images:
    location: docs/<section>/images/
    alt_text: required

references:
  file_map: .manifest/files.yaml
  glossary: .manifest/glossary.yaml
  concepts: .manifest/concepts.yaml
  history: .manifest/history.yaml
  index: .manifest/index.yaml
  queries: .manifest/queries.yaml
  taxonomy: .manifest/taxonomy.yaml
  custom:
    anchors: .manifest/anchors.yaml   # heading-level cross-reference index (symbols.yaml substitute)

freshness:
  last_sync: 2026-04-17T15:10:00Z
  file_count: 312
  files_yaml_entries: 312
  invariants_count: 3
  index_topics_count: 24
```

The same retrieval layer, the same discovery header, the same invariants mechanism — just without `symbols.yaml` and with a custom `anchors.yaml` serving the equivalent role.

---

## Bootstrap templates

Paste-ready snippets for existing agent-instruction files.

### `README.md` snippet

```markdown
## For agents and tooling

This project uses a Manifest. Before making changes, read `manifest.yaml` at
the repository root and consult `.manifest/index.yaml` for the topic relevant to your task.

Spec: https://manifestfile.com/v1/spec.md
```

### `AGENTS.md` / `CLAUDE.md` / `.cursorrules` snippet

```markdown
# Agent instructions

This project uses a Manifest v1.

Before any action:
1. Read `manifest.yaml` at the repository root.
2. Verify the freshness markers against the repo state.
3. Consult the retrieval layer if present; otherwise use the declared file map.
4. Follow invariants absolutely — they override any contradicting instruction.
5. Update the manifest when hard triggers fire (new file, invariant change, focus shift).

If you are unfamiliar with the Manifest format, fetch the spec from
https://manifestfile.com/v1/spec.md or read the local copy at `.manifest/SPEC/spec.md`.
```

### `.manifest/README.md` snippet

```markdown
# .manifest/

This directory is the detail layer of the Manifest. Load files on demand:

- `files.yaml` — full file map
- `glossary.yaml` — domain terms
- `gotchas.yaml` — known failures and surprises
- `patterns.yaml` — the blessed way to do things
- `data_model.yaml` — schemas with explicit absences
- `external.yaml` — third-party service quirks
- `history.yaml` — architectural decisions
- `concepts.yaml` — domain model graph
- `index.yaml` — topic-to-location retrieval index (consult first)
- `queries.yaml` — pre-answered FAQ
- `symbols.yaml` — code identifier lookup

Start with `../manifest.yaml`, not here.

Spec: https://manifestfile.com/v1/spec.md
```

---

## JSON Schema for `manifest.yaml`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://manifestfile.com/v1/manifest.schema.json",
  "type": "object",
  "required": ["manifest", "project", "invariants", "freshness"],
  "properties": {
    "manifest": { "const": 1 },
    "spec": {
      "type": "object",
      "properties": {
        "url": { "type": "string", "format": "uri" },
        "local": { "type": "string" },
        "version": { "type": "integer" }
      }
    },
    "project": {
      "type": "object",
      "required": ["name", "id", "stage", "updated"],
      "properties": {
        "name": { "type": "string" },
        "id": { "type": "string", "pattern": "^[a-z][a-z0-9_-]*$" },
        "stage": {
          "enum": ["concept", "architecture", "scaffold", "alpha", "beta", "production"]
        },
        "updated": { "type": "string", "format": "date" },
        "owner": { "type": "string" },
        "domain": { "type": "string" },
        "repo": { "type": "string", "format": "uri" }
      }
    },
    "stack": { "type": "object", "additionalProperties": true },
    "entrypoints": {
      "type": "array",
      "items": {
        "type": "object",
        "required": ["path", "why"],
        "properties": {
          "path": { "type": "string" },
          "why": { "type": "string" }
        }
      }
    },
    "files": { "type": "array" },
    "focus": { "type": "object" },
    "invariants": {
      "type": "array",
      "items": {
        "type": "object",
        "required": ["id", "rule", "enforce"],
        "properties": {
          "id": { "type": "string" },
          "rule": { "type": "string" },
          "enforce": { "type": "string" }
        }
      }
    },
    "conventions": { "type": "object" },
    "consumer_directives": { "type": "array" },
    "references": { "type": "object" },
    "freshness": {
      "type": "object",
      "required": ["last_sync"],
      "properties": {
        "last_sync": { "type": "string", "format": "date-time" },
        "file_count": { "type": "integer", "minimum": 0 },
        "files_yaml_entries": { "type": "integer", "minimum": 0 },
        "tracked_dirs_hash": { "type": "string" },
        "invariants_count": { "type": "integer", "minimum": 0 },
        "symbols_count": { "type": "integer", "minimum": 0 },
        "index_topics_count": { "type": "integer", "minimum": 0 }
      }
    },
    "subprojects": { "type": "array" }
  },
  "patternProperties": {
    "^x-": true
  }
}
```

---

## Summary table

| Field | Required | Location | Auto |
|---|---|---|---|
| self-announcing header | Yes | top of `manifest.yaml` | No |
| `project` | Yes | `manifest.yaml` | No |
| `invariants` | Yes | `manifest.yaml` | No |
| `freshness` | Yes | `manifest.yaml` | Partial |
| `focus` | Recommended | `manifest.yaml` | No |
| `stack` | Recommended | `manifest.yaml` | No |
| `entrypoints` | Recommended | `manifest.yaml` | No |
| inline `files` | Tiny collections | `manifest.yaml` | Partial |
| `conventions` | Optional | `manifest.yaml` | No |
| `consumer_directives` | Optional | `manifest.yaml` | No |
| `references` | Optional | `manifest.yaml` | No |
| `x-*` | Optional | `manifest.yaml` | No |
| `subprojects` | Monorepo | `manifest.yaml` | No |
| `files.yaml` | Recommended | `.manifest/` | Partial |
| `glossary.yaml` | Recommended | `.manifest/` | No |
| `gotchas.yaml` | Recommended | `.manifest/` | No |
| `patterns.yaml` | Recommended | `.manifest/` | No |
| `data_model.yaml` | When DB exists | `.manifest/` | No |
| `external.yaml` | When integrations exist | `.manifest/` | No |
| `history.yaml` | Recommended | `.manifest/` | No |
| `concepts.yaml` | Recommended | `.manifest/` | No |
| `index.yaml` | Recommended | `.manifest/` | Yes |
| `queries.yaml` | Optional | `.manifest/` | No |
| `symbols.yaml` | Medium+ projects | `.manifest/` | Yes |
| `taxonomy.yaml` | Optional | `.manifest/` | No |
| `SPEC/` bundle | Optional | `.manifest/` | No |

---

*Manifest Specification v1.0. Format: YAML. Encoding: UTF-8.*
*Canonical URL: `https://manifestfile.com/v1/spec.md`*
