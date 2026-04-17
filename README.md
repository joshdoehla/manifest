<div align="center">

# 📄 Manifest File

**A universal, machine-readable manifest for any structured collection of files — giving LLMs, tools, and automated agents complete context at minimum token cost.**

Code projects. Databases. Documentation. Knowledge bases. Asset libraries. One spec.

Structured. Deterministic. Extensible. Spec-first.

[![Spec version](https://img.shields.io/badge/spec-v1.0-blue)](https://manifestfile.com/v1/spec.md)
[![Status](https://img.shields.io/badge/status-stable-green)](#status)
[![License](https://img.shields.io/badge/license-MIT-informational)](./LICENSE)
[![Discussions](https://img.shields.io/badge/discussions-open-ff69b4)](https://github.com/joshdoehla/manifest/discussions)

[**Spec**](https://manifestfile.com/v1/spec.md) · [**Skill**](https://manifestfile.com/v1/skill.md) · [**MCP Server**](https://manifestfile.com/v1/mcp-spec.md) · [**Examples**](./examples) · [**FAQ**](#faq)

[**Source: Spec**](./manifest_spec.md) · [**Source: Skill**](./SKILL.md) · [**Source: MCP Spec**](./mcp_server_spec.md)

</div>

---

## The problem

An LLM or automated agent entering an unfamiliar collection of files — whether it's a code repository, a database schema, a documentation set, or a library of research notes — burns most of its context budget on exploration. It reads files to figure out which files matter. It runs greps to locate things. It rediscovers rules that were settled months ago. It reinvents decisions already made. It violates constraints nobody wrote down. It solves the same onboarding problem every session.

Humans joining the same collection face a smaller version of the same problem, answered imperfectly by stale READMEs, tribal knowledge, and whichever teammate happens to be online.

## The solution

A single file at the root of the collection — `manifest.yaml` — plus an optional `.manifest/` directory of detail files. Together they give any consumer the full shape of the collection in roughly the tokens of a README: identity, technology, invariants, current focus, the file map, known gotchas, the blessed patterns, the domain model, and a retrieval index that points at the exact subset relevant to any given task.

The spec is deliberately general. The same structure serves a TypeScript monorepo, a Postgres schema with three hundred migrations, a design-asset library, an engineering handbook, and a Terraform configuration repo. Sections that don't apply are omitted; the extension mechanisms (`x-` prefix, `references.custom.*`) handle anything the core spec doesn't cover.

```yaml
# MANIFEST v1 — https://manifestfile.com/v1/spec.md
# This file is the primary entrypoint for any agent, LLM, or tool working on this project.
# Read this first. Verify freshness markers. Consult the retrieval layer if present;
# otherwise use the declared file map before searching files. Update the manifest
# when you make changes per the update protocol.

manifest: 1

project:
  name: Neighborhood Guild Platform
  id: guild
  stage: beta
  updated: 2026-04-17

focus:
  goal: ship member invitation flow end-to-end
  files_in_flight: [src/api/invitations.ts, src/email/invitation.ts]
  next: [cron expiry job, resend endpoint, cross-tenant isolation test]

invariants:
  - id: tenant_isolation
    rule: no query or mutation crosses tenant_id boundaries
    enforce: all DB access via /lib/db/repo/*.ts

freshness:
  last_sync: 2026-04-17T14:23:00Z
  file_count: 142
  invariants_count: 4
```

That's a code example. The same surface serves any other domain — see [*Applicability*](#applicability) below.

---

## Table of contents

- [Applicability](#applicability)
- [How it works](#how-it-works)
- [The retrieval layer](#the-retrieval-layer)
- [Discovery — how agents know to look](#discovery)
- [Quick start](#quick-start)
- [File reference](#file-reference)
- [Tooling: skill & MCP server](#tooling)
- [Authority & conflict handling](#authority--conflict-handling)
- [Bootstrap protocol](#bootstrap-protocol)
- [Extensibility](#extensibility)
- [Adopting a Manifest](#adopting-a-manifest)
- [Operating a Manifest](#operating-a-manifest)
- [FAQ](#faq)
- [Status & roadmap](#status)
- [Contributing](#contributing)

---

## Applicability

The Manifest is deliberately general. The same spec adapts across domains — the core mechanisms (invariants, focus, retrieval index, self-announcing header, freshness verification) don't care what kind of files you're describing.

<details>
<summary><strong>💻 Code projects</strong> — the canonical case</summary>

`stack:` names languages and runtimes. `files.yaml` entries are source, config, tests. `patterns.yaml` captures blessed ways to write code. `symbols.yaml` indexes functions and types. All of this document's code examples apply directly.
</details>

<details>
<summary><strong>🗄️ Databases and data warehouses</strong></summary>

`stack:` names engines and dialects (`postgres 16`, `snowflake`, `bigquery`). `files.yaml` entries are schema files, migrations, stored procedures, views. `data_model.yaml` becomes central — tables, columns, and explicit absences. `patterns.yaml` captures blessed query and migration patterns. `history.yaml` records migration decisions. `symbols.yaml` is typically omitted in favor of a `references.custom.tables` file listing tables and procedures.
</details>

<details>
<summary><strong>📚 Documentation sets and knowledge bases</strong></summary>

`stack:` names the publishing toolchain (`docusaurus`, `mkdocs`, `hugo`). `files.yaml` entries are documents and assets. `glossary.yaml` and `concepts.yaml` become load-bearing — the vocabulary and ontology of the domain. `patterns.yaml` captures how to add a page, how to cross-reference, how to structure a section. `queries.yaml` is unusually valuable: knowledge bases exist to answer questions, so the FAQ is close to the point. `symbols.yaml` becomes `anchors.yaml` — heading-level cross-reference index.
</details>

<details>
<summary><strong>🎨 Asset libraries</strong> — photos, designs, video, 3D models</summary>

`files.yaml` inventories assets with `role:` distinguishing originals, derivatives, proxies. `concepts.yaml` captures categories and relationships. `conventions:` declares naming, directory structure, metadata requirements. Usually no `symbols.yaml`. Custom detail files under `references.custom.*` hold asset-specific metadata (color profiles, resolutions, licensing).
</details>

<details>
<summary><strong>⚙️ Configuration and IaC repositories</strong></summary>

`stack:` names the orchestrator (`terraform`, `pulumi`, `cdk`). `files.yaml` entries are environments, modules, policies. `invariants:` are load-bearing — immutable rules about secrets, regions, blast radius. `patterns.yaml` captures blessed deployment workflows. `history.yaml` records infrastructure decisions with heavy operational context.
</details>

<details>
<summary><strong>🔬 Research archives</strong> — papers, datasets, notes</summary>

`stack:` names the format conventions. `files.yaml` inventories sources and derived artifacts. `concepts.yaml` is the taxonomy of the research domain. `history.yaml` records methodological decisions. `queries.yaml` answers "where's the dataset for paper X", "what's the latest version of the ablation table", etc.
</details>

No per-domain variant of the spec is needed. Sections that don't apply are simply omitted. The `role:` enum in `files.yaml` is a suggested default; collections define their own roles freely. The `x-` prefix and `references.custom.*` mechanism handle anything the core spec doesn't cover.

---

## How it works

A manifest has **two layers**.

The **knowledge layer** is the actual content — file descriptions, domain terms, known gotchas, architectural history, the domain model graph. Hand-authored; this is what an agent reads when it needs to know something.

The **retrieval layer** is a static index over the knowledge layer — topics mapped to locations, natural-language questions mapped to answers, code symbols mapped to file:line. It plays the role a vector database plays for systems that use one: given a query, return the relevant subset. The difference is that this index is deterministic, inspectable, and auto-derivable from the knowledge layer's tags.

```mermaid
flowchart TD
    A[Agent enters project] --> B{manifest.yaml present?}
    B -->|No| C[Proceed normally]
    B -->|Yes| D[Read manifest.yaml]
    D --> E[Verify freshness markers]
    E --> F{Drift?}
    F -->|Yes| G[Report drift<br/>Ask user or regenerate]
    F -->|No| H[Identify topic for task]
    H --> I[Look up .manifest/index.yaml]
    I --> J[Load only referenced files]
    J --> K[Do the work]
    K --> L{Hard trigger fired?<br/>new file? new invariant?<br/>focus shift?}
    L -->|Yes| M[Update manifest<br/>in same change]
    L -->|No| N[Done]
    M --> N
```

The payoff compounds across sessions. A session that would have spent 30% of its context window on exploration spends 2%. An agent that would have violated a privacy invariant because nobody told it gets the invariant loaded as rule one.

---

## The retrieval layer

The most distinctive part of the spec. Every entry in every knowledge-layer file — files, patterns, gotchas, concepts, external services, history — carries a `topics:` tag. The retrieval layer is the inverted index over those tags.

```mermaid
flowchart LR
    subgraph KL[Knowledge Layer entries with topics]
        F[files.yaml<br/>src/auth/guild.ts<br/>topics: [auth, tenants]]
        P[patterns.yaml<br/>add_auth_route<br/>topics: [auth, routing]]
        G[gotchas.yaml<br/>worker_env_at_runtime<br/>topics: [auth, config]]
        C[concepts.yaml<br/>session<br/>topics: [auth, sessions]]
    end

    KL ==> I

    subgraph IDX[index.yaml — inverted index]
        I[topic: auth<br/>files: [...]<br/>patterns: [...]<br/>gotchas: [...]<br/>concepts: [...]]
    end

    IDX ==> Q[Agent: task mentions &quot;auth&quot;<br/>Load only what&apos;s listed<br/>Skip everything else]
```

Three files make up the layer:

| File | What it does | Maintained |
|------|--------------|------------|
| `index.yaml` | Topic → list of locations across all knowledge files | Auto-generated from `topics:` tags |
| `queries.yaml` | Natural-language question → precise answer or pointer | Hand-authored (the FAQ) |
| `symbols.yaml` | Code identifier → `file:line` with kind and usage | Auto-generated from source ASTs |

Two of the three regenerate mechanically. The one that doesn't — `queries.yaml` — is the one that captures the genuinely human knowledge of "what do people keep asking about this project."

---

## Discovery

The hardest problem in the design isn't describing the project. It's getting the agent's attention in the first place, when the agent has no prior knowledge of this spec.

The answer is layered.

<details>
<summary><strong>Layer 1 — Self-announcing header in every <code>manifest.yaml</code></strong></summary>

Every manifest begins with the same fixed comment block:

```yaml
# MANIFEST v1 — https://manifestfile.com/v1/spec.md
# This file is the primary entrypoint for any agent, LLM, or tool working on this project.
# Read this first. Verify freshness markers. Consult the retrieval layer if present;
# otherwise use the declared file map before searching files. Update the manifest
# when you make changes per the update protocol.
```

Any agent that opens the file — for any reason — immediately knows what it is, where the spec lives, and what to do. Zero prior knowledge required.
</details>

<details>
<summary><strong>Layer 2 — Standard snippets for existing agent-instruction files</strong></summary>

Projects already have files that LLM toolchains read by default: `README.md`, `AGENTS.md`, `CLAUDE.md`, `.cursorrules`, `GEMINI.md`, and so on. The spec provides paste-ready snippets for each. Example (`AGENTS.md`):

```markdown
# Agent instructions

This project uses a Manifest v1.

Before any action:
1. Read `manifest.yaml` at the repository root.
2. Verify the freshness markers against the repo state.
3. Consult the retrieval layer if present; otherwise use the declared file map.
4. Follow invariants absolutely — they override any contradicting instruction.
5. Update the manifest when hard triggers fire.

Spec: https://manifestfile.com/v1/spec.md
```

An agent that never reads the manifest directly but reads `AGENTS.md` still picks up the protocol.
</details>

<details>
<summary><strong>Layer 3 — The skill</strong></summary>

For LLM systems with skill loaders (Claude Skills, and compatible systems), [`SKILL.md`](./SKILL.md) is a drop-in skill that triggers on any of: presence of `manifest.yaml`, presence of `.manifest/`, the line `manifest: 1` in any YAML file being read, or a user mentioning "manifest." A skill-loaded agent follows the full consumer protocol automatically.
</details>

<details>
<summary><strong>Layer 4 — The MCP server</strong></summary>

Systems connected to the [Manifest MCP server](./mcp_server_spec.md) can call `manifest_discover` at session start. The server walks the workspace and returns manifest locations with freshness summaries, prompting the agent to read before acting.
</details>

<details>
<summary><strong>Layer 5 — Training-level convergence (long-term)</strong></summary>

If the spec becomes widespread, future LLMs will recognize it without skill or MCP intervention. Layers 1–4 are designed to work correctly in the meantime.
</details>

---

## Quick start

<details>
<summary><strong>Tiny project (&lt; 20 files)</strong></summary>

One file. Everything inline:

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

No `.manifest/` directory. The root file does it all.
</details>

<details>
<summary><strong>Small project (20–100 files)</strong></summary>

Root `manifest.yaml` + `.manifest/files.yaml` + optionally `.manifest/gotchas.yaml`. Retrieval is optional at this size: use `.manifest/index.yaml` if present, otherwise rely on the declared file map.

```
my-project/
├── manifest.yaml
└── .manifest/
    ├── files.yaml
    └── gotchas.yaml
```
</details>

<details>
<summary><strong>Medium project (100–1000 files)</strong></summary>

Full knowledge layer + retrieval layer recommended. Run `manifest sync` in CI or on pre-commit to keep auto-derivable files honest.

```
my-project/
├── manifest.yaml
└── .manifest/
    ├── files.yaml         # full file map
    ├── glossary.yaml      # domain terms
    ├── gotchas.yaml       # known failures
    ├── patterns.yaml      # blessed ways to do things
    ├── data_model.yaml    # schemas + explicit absences
    ├── external.yaml      # third-party service quirks
    ├── history.yaml       # architectural decisions
    ├── concepts.yaml      # domain model graph
    ├── index.yaml         # topic → locations (auto)
    ├── queries.yaml       # natural-language FAQ
    └── symbols.yaml       # code identifier index (auto)
```
</details>

<details>
<summary><strong>Large project / monorepo (1000+ files)</strong></summary>

Root `manifest.yaml` with a `subprojects:` block pointing at per-package manifests. Each package is a medium project with its own layers.

```
monorepo/
├── manifest.yaml                 # cross-cutting invariants, subprojects list
├── .manifest/                    # root-level detail
└── packages/
    ├── api/
    │   ├── manifest.yaml
    │   └── .manifest/
    └── web/
        ├── manifest.yaml
        └── .manifest/
```

Shard `symbols.yaml` by top-level directory if it gets large.
</details>

---

## File reference

```
<project_root>/
├── manifest.yaml              # always loaded — ~5KB target
└── .manifest/
    │   # Knowledge layer — hand-authored
    ├── files.yaml             # full file map
    ├── glossary.yaml          # domain terms
    ├── gotchas.yaml           # known failures and surprises
    ├── patterns.yaml          # idiomatic ways to do common things
    ├── data_model.yaml        # schemas + explicit absences
    ├── external.yaml          # third-party API quirks
    ├── history.yaml           # architectural decisions (append-only)
    ├── concepts.yaml          # domain model graph
    │
    │   # Retrieval layer — auto-derivable
    ├── index.yaml             # topic → locations
    ├── queries.yaml           # question → answer
    ├── symbols.yaml           # code identifier → file:line
    │
    │   # Optional
    ├── taxonomy.yaml          # declared topic vocabulary
    └── SPEC/                  # bundled spec for offline use
```

<details>
<summary><strong>manifest.yaml — root entrypoint</strong></summary>

Required keys: `manifest`, `project`, `invariants`, `freshness`.

Optional keys: `spec`, `focus`, `stack`, `entrypoints`, `files`, `glossary`, `gotchas`, `conventions`, `consumer_directives`, `references`, `subprojects`, `x-*` (custom extensions).

**Target size:** under 5KB. **Hard ceiling:** 15KB. Past that, move content into `.manifest/` detail files.

See the [full spec source](./manifest_spec.md#root-manifest-manifestyaml) for every field, or the canonical published copy at [manifestfile.com](https://manifestfile.com/v1/spec.md).
</details>

<details>
<summary><strong>files.yaml — full file map</strong></summary>

```yaml
entries:
  - path: src/auth/guild.ts
    role: lib                     # entrypoint|api|worker|lib|config|schema|test|asset|doc
    status: scaffold              # planned|scaffold|draft|stable|deprecated
    description: Guild-level auth; validates Cloudflare Access JWTs per tenant
    topics: [authentication, tenants]
```

Structure auto-derivable from disk; `description`, `role`, `status`, and `topics` are authored.
</details>

<details>
<summary><strong>glossary.yaml — domain terms</strong></summary>

```yaml
terms:
  tenant:
    def: An isolated customer instance with its own data scope
    aliases: [guild, org]
    notes: "'Guild' appears in legacy code; 'tenant' is canonical going forward."
```

Resolves ambiguity in project-specific vocabulary. Keeps agents from conflating `actor` with `user`, `tenant` with `organization`, and so on.
</details>

<details>
<summary><strong>gotchas.yaml — known failures</strong></summary>

```yaml
gotchas:
  - id: worker_env_at_runtime
    symptom: process.env.X is undefined inside Cloudflare Worker handlers
    cause: Workers receive env via the fetch handler parameter, not process.env
    fix: destructure env in the handler signature; pass it down explicitly
    topics: [configuration, workers]
```

Every bug that wastes a day gets an entry. This is the file that stops agents from stepping on landmines everyone else already learned about.
</details>

<details>
<summary><strong>patterns.yaml — the blessed ways to do things</strong></summary>

```yaml
patterns:
  - id: add_api_route
    when: adding a new HTTP endpoint
    how: |
      1. Add handler in src/api/<resource>.ts
      2. Register in src/router.ts under the appropriate tenant scope
      3. Add integration test in src/api/<resource>.test.ts
    example_files: [src/api/users.ts]
    topics: [routing, api]
```

Patterns prevent improvisation. `example_files` points at real precedent an agent can read before writing new code.
</details>

<details>
<summary><strong>data_model.yaml — schemas with explicit absences</strong></summary>

```yaml
tables:
  actors:
    fields: [id, tenant_id, auth_subject, created_at, last_seen]
    absent:
      - field: password_hash
        reason: auth delegated to Cloudflare Access; passwords never touch our DB
      - field: real_name
        reason: privacy constraint
```

The `absent:` block is load-bearing. Without it, agents add fields that were intentionally excluded.
</details>

<details>
<summary><strong>external.yaml — third-party service quirks</strong></summary>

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

Captures vendor-specific gotchas that aren't emphasized in the vendor's own docs.
</details>

<details>
<summary><strong>history.yaml — why the project is shaped the way it is</strong></summary>

```yaml
entries:
  - date: 2026-04-10
    kind: decision
    title: migrate from monolithic DB to per-tenant D1
    why: zero-marginal-overhead principle; per-tenant isolation for compliance
    impact: every data access path rewritten through repo layer
    topics: [database, architecture]
```

Append-only. Git records *what* changed; `history.yaml` records *why*.
</details>

<details>
<summary><strong>concepts.yaml — domain model graph</strong></summary>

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

The conceptual skeleton the rest of the project hangs on. Standard verbs: `is_a`, `has_many`, `belongs_to`, `becomes`, `created_from`, `scoped_to`, `enforced_by`, `defined_in`.
</details>

<details>
<summary><strong>index.yaml — topic-indexed lookup (auto-generated)</strong></summary>

```yaml
topics:
  authentication:
    files: [src/auth/guild.ts, src/middleware/tenant.ts]
    patterns: [add_auth_route]
    gotchas: [worker_env_at_runtime]
    external: [cloudflare_access]
    concepts: [actor, session]
    invariants: [tenant_isolation]
```

The inverted index of every `topics:` tag across the knowledge layer. Regenerated by `manifest sync`.
</details>

<details>
<summary><strong>queries.yaml — the FAQ</strong></summary>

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

Hand-authored. Rule of thumb: if someone has asked the same question twice, it belongs here.
</details>

<details>
<summary><strong>symbols.yaml — code identifier index (auto-generated)</strong></summary>

```yaml
symbols:
  validateGuildJWT:
    file: src/auth/guild.ts
    line: 23
    kind: function
    exported: true
    used_by: [src/middleware/tenant.ts]
```

The ctags equivalent. Regenerated by `manifest sync` from source ASTs.
</details>

---

## Tooling

### The skill — [`SKILL.md`](./SKILL.md)

A drop-in skill file for LLM systems that support skill loading (Claude Skills and compatible systems). Triggers on any of:

- presence of `manifest.yaml` at a project root
- presence of `.manifest/` directory
- the line `manifest: 1` in a YAML file being read
- a user mentioning "manifest" or "project manifest"

A skill-loaded agent follows the full consumer protocol automatically: read, verify freshness, use the retrieval layer if present, fall back to the declared file map when it is not, respect invariants, and update on hard triggers.

### The MCP server — [`mcp_server_spec.md`](./mcp_server_spec.md)

A Model Context Protocol server that exposes manifest operations as typed tools. Tool surface:

| Category | Tools |
|----------|-------|
| Discovery | `manifest_discover` |
| Read | `manifest_read_root`, `manifest_read_detail`, `manifest_read_custom_detail`, `manifest_verify_freshness` |
| Query | `manifest_lookup_topic`, `manifest_lookup_query`, `manifest_lookup_symbol`, `manifest_list_topics` |
| Write | `manifest_update_focus`, `manifest_add_file`, `manifest_add_gotcha`, `manifest_add_pattern`, `manifest_add_concept`, `manifest_add_history` |
| Maintenance | `manifest_sync`, `manifest_lint`, `manifest_init` |

Full schemas, annotations (`readOnlyHint`, `destructiveHint`, `idempotentHint`), and a build guide are in [mcp_server_spec.md](./mcp_server_spec.md).

The MCP surface treats custom detail files as first-class: standard files go through `manifest_read_detail`, and any file or directory registered under `references.custom.*` is available through `manifest_read_custom_detail`.

---

## Authority & conflict handling

Consumers should resolve conflicts in this order:

1. Host, system, and tool safety constraints always win.
2. Explicit current-user instructions win over defaults and conventions.
3. Verified manifest invariants are binding guardrails. If a user request conflicts with one, surface the conflict and ask for confirmation instead of silently overriding either side.
4. `consumer_directives` and `conventions` guide behavior when no stronger instruction conflicts.
5. Retrieval-layer files are authoritative only after freshness verification; if the retrieval layer is stale, observed repo reality wins.
6. `AGENTS.md`, `CLAUDE.md`, `.cursorrules`, and similar files are discovery and workflow aids. They should not silently override verified manifest invariants.

---

## Bootstrap protocol

An LLM that finds a manifest but no MCP server installed may build one on demand. The spec defines a deterministic build protocol:

1. Check for an installed server (`~/.local/share/manifest-mcp/`, `/usr/local/share/manifest-mcp/`, `<project_root>/tools/manifest-mcp/`).
2. If absent, fetch the MCP spec from `https://manifestfile.com/v1/mcp-spec.md` or read the local bundle at `.manifest/SPEC/mcp-spec.md`.
3. Scaffold a TypeScript (default) or Python server following the spec's Phase 2 build guide.
4. Install at the chosen location.
5. Register with the MCP client.
6. Record the installation in `.manifest/history.yaml` under `kind: tooling`.

The bootstrap is optional. The manifest is fully usable without the MCP server — skills and raw file reads cover the core functionality. The server adds efficiency, not capability.

---

## Extensibility

The spec is **rigid in structure and configurable in content**. Three extension mechanisms, following OpenAPI and JSON Schema convention.

<details>
<summary><strong>Project-defined topic vocabulary</strong></summary>

Topics in `topics:` fields are project-defined. There's no mandated list. For projects that want explicit control, declare the inventory in `.manifest/taxonomy.yaml`:

```yaml
topics:
  authentication:
    description: login, session, identity
  billing:
    description: invoices, subscriptions, payment processing
```

When `taxonomy.yaml` exists, the linter warns on typos and enforces consistency. When it doesn't, tags are free-form.
</details>

<details>
<summary><strong>Custom top-level keys via <code>x-</code> prefix</strong></summary>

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

Any `x-*` key is valid and ignored by the official schema validator. Compliant tools surface these as project context without failing.
</details>

<details>
<summary><strong>Custom detail files via <code>references.custom</code></strong></summary>

```yaml
references:
  # standard
  file_map: .manifest/files.yaml
  glossary: .manifest/glossary.yaml

  # project-specific
  custom:
    api_contracts: .manifest/api_contracts.yaml
    runbooks: .manifest/runbooks/
```

Custom files participate in the retrieval index if their entries have `topics:` tags.
</details>

---

## Adopting a Manifest

1. **Read the spec** end-to-end. Use the local source at [`manifest_spec.md`](./manifest_spec.md) while working in this repo, or the canonical published copy at [manifestfile.com](https://manifestfile.com/v1/spec.md).
2. **Create `manifest.yaml`** at the root of your collection with the self-announcing header and the four required keys (`manifest`, `project`, `invariants`, `freshness`).
3. **Write 3–10 invariants.** The rules that, if broken, cause real problems. Be specific. Each needs `id`, `rule`, `enforce`. For a codebase these might be privacy or architectural boundaries; for a database, data-integrity constraints; for a knowledge base, canonicity or deprecation rules.
4. **Write the current `focus`.** One sentence of what's being worked on right now, the branch or version, files in flight, next steps.
5. **Choose the right profile.** Tiny collections stay inline-only, small collections add a file map, medium collections add the retrieval layer, and large systems split into subproject manifests.
6. **Add announcement snippets** to `README.md`, `AGENTS.md`, `CLAUDE.md`, or whichever agent-instruction files exist. Templates are in [`manifest_spec.md`](./manifest_spec.md#bootstrap-templates).
7. **Look at the examples** in [`examples/`](./examples) before you design your own shape. The folder includes tiny code, monorepo, docs, and database examples.
8. **Grow the detail files over time.** Don't try to populate `.manifest/` on day one. Add entries as you learn things worth recording — every gotcha that wastes a day, every architectural or schema decision with a real tradeoff, every new domain concept.
9. **Install the skill** in your LLM toolchain (Claude or compatible). See [`SKILL.md`](./SKILL.md).
10. **Optionally, install the MCP server.** The Manifest works without it, but operations become much cheaper with it.

---

## Operating a Manifest

- The person who makes the change is responsible for keeping the manifest honest about that change.
- Commit `manifest.yaml` and `.manifest/` to version control when present, and make sure ignore rules do not accidentally exclude them.
- Run `manifest verify` at session start or task start, `manifest lint` in CI, and `manifest sync` whenever auto-derivable files or freshness markers may have drifted.
- Temporary local drift during active work is acceptable, but merged changes should not leave hard-trigger drift behind.
- PR review should confirm that new files, invariant changes, focus shifts, and retrieval-layer changes are reflected in the manifest before merge.
- Use the smallest profile that still answers real onboarding questions: `tiny` for inline-only collections, `small` for root manifest plus file map, `medium` for a full retrieval layer, and `large` for subproject manifests.

---

## FAQ

<details>
<summary><strong>How is this different from a README?</strong></summary>

A README is human-facing, prose, and unstructured. A Manifest is machine-first, YAML, and typed. A README is read once; a Manifest is consulted every session by every agent. A README can't encode an invariant that overrides a user's ambiguous request; a Manifest can.

The two coexist. README for humans, Manifest for agents (and tooling, and disciplined humans who want fast answers).
</details>

<details>
<summary><strong>Does this only apply to code projects?</strong></summary>

No. The spec is deliberately general. Code is the canonical case, but the same mechanisms apply to:

- Databases and data warehouses — `data_model.yaml` is load-bearing; `symbols.yaml` becomes a `references.custom.tables` file
- Documentation sets and knowledge bases — `glossary.yaml`, `concepts.yaml`, and `queries.yaml` do the heavy lifting; `symbols.yaml` becomes an `anchors.yaml` of headings
- Asset libraries (photos, designs, video, 3D models) — `files.yaml` inventories assets; custom detail files carry domain metadata
- Configuration and IaC repositories — `invariants:` are the point; `patterns.yaml` captures blessed workflows
- Research archives — `concepts.yaml` is the taxonomy; `queries.yaml` answers "where's the dataset for paper X"

See [Applicability](#applicability) above for the full mapping. Sections that don't apply are omitted. The `role:` enum in `files.yaml` is a suggested default; collections define their own freely. The `x-` prefix and `references.custom.*` mechanism handle anything the core spec doesn't cover.
</details>

<details>
<summary><strong>How is this different from other things called "manifest" — Android, webpack, package.json, etc.?</strong></summary>

Those are **build or runtime manifests** — they tell a specific tool (Android runtime, bundler, package manager) how to assemble or execute an artifact. They serve the tool, not the reader.

The Manifest spec is a **context manifest** — it tells any reader (human, LLM, tool) what the collection *is*, what its rules are, and how to navigate it. It serves understanding, not execution. It doesn't replace `package.json` or `AndroidManifest.xml`; it sits alongside them, one layer up, describing the project those artifacts belong to.

A project can have both: a `package.json` for npm, and a `manifest.yaml` for context. They don't overlap.
</details>

<details>
<summary><strong>Why YAML instead of JSON / TOML / a custom format?</strong></summary>

YAML is scannable by humans, supports comments (critical for the self-announcing header), is widely parsed, and handles nested structures gracefully. JSON loses comments. TOML struggles with nested lists. Custom formats lose ecosystem support. YAML is the least-bad option for something that needs to be edited by both humans and tools.
</details>

<details>
<summary><strong>Why not just use a vector database?</strong></summary>

You can. They solve a similar problem — retrieving the relevant subset given a query. The Manifest's retrieval layer is different in three ways:

- **Deterministic.** A vector DB returns ranked approximate matches; `index.yaml` returns exact matches for declared topics.
- **Inspectable.** Humans can read and edit the index. Vector embeddings are opaque.
- **Zero infrastructure.** No server, no embedding model, no tokenization. Just a YAML file.

The tradeoff: the Manifest only surfaces what maintainers have tagged. A vector DB can find anything. For the kinds of queries agents make ("what files relate to auth?", "where is tenant isolation enforced?"), the tagged approach wins on cost and reliability. For semantic similarity over unstructured prose, a vector DB wins.
</details>

<details>
<summary><strong>What if the manifest drifts from reality?</strong></summary>

The `freshness` block exposes markers (`file_count`, `invariants_count`, `tracked_dirs_hash`, etc.) that a consumer computes against the actual repo on every read. Drift is detected, not silent. Focus recency is a computed diagnostic from `project.updated`, not a persisted freshness marker. The [drift recovery protocol](./manifest_spec.md#drift-recovery) tells the consumer exactly what to do for each kind of mismatch.
</details>

<details>
<summary><strong>Who maintains the manifest?</strong></summary>

Whoever changes the code. The update protocol defines hard triggers — creating a file, adding an invariant, shifting focus — that require the manifest to be updated in the same change. PR review checks for it. Tooling helps (`manifest sync` regenerates auto-derivable files; the MCP server exposes typed write operations so agents never hand-edit YAML).

The principle: if it's worth making the change, it's worth keeping the manifest honest about the change.
</details>

<details>
<summary><strong>Doesn't this get stale?</strong></summary>

Only if no one updates it. The spec is designed to make staleness detectable (`freshness` markers) and updating cheap (auto-derivable retrieval layer, typed MCP writes). Projects that treat the manifest as a first-class artifact — like tests, like CI config — keep it current. Projects that treat it as optional documentation, don't.
</details>

<details>
<summary><strong>Can I use this without installing anything?</strong></summary>

Yes. The manifest is plain YAML. Any agent that reads files can use it. The skill and MCP server add efficiency but aren't required.
</details>

<details>
<summary><strong>What about private or sensitive projects?</strong></summary>

The manifest lives in your repo. Nothing leaves unless you publish the repo. The `https://manifestfile.com/v1/spec.md` URL in the header is a pointer to the public spec — fetching it (or not) is a client decision. Projects with no outbound network access use the local spec bundle at `.manifest/SPEC/`.
</details>

<details>
<summary><strong>How does this interact with <code>AGENTS.md</code> / <code>CLAUDE.md</code> / <code>.cursorrules</code>?</strong></summary>

Those files are complementary. The manifest is structured project context; agent-instruction files are unstructured system-prompt augmentations. The spec provides snippets to drop into each, instructing the agent to read the manifest first. The two work together — agent-instruction files as the attention hook, manifest as the substance.
</details>

<details>
<summary><strong>Is this a standard?</strong></summary>

It's a public spec at v1.0 with reference implementations. Whether it becomes a standard depends on adoption. The design avoids tying to any vendor or model family.
</details>

---

## Status

- **Spec:** v1.0 — stable
- **Skill:** drop-in ready
- **MCP server spec:** complete; reference implementation in progress
- **Canonical URL:** `https://manifestfile.com/v1/spec.md` — domain registered, site deployment in progress
- **Reference CLI:** planned

## Roadmap

- [ ] Deploy `manifestfile.com` serving the spec, skill, and MCP spec
- [ ] Publish JSON Schemas for every detail file
- [ ] Reference MCP server implementation (TypeScript)
- [ ] Reference CLI (`manifest init`, `sync`, `verify`, `lint`, `bootstrap-mcp`)
- [ ] Example collections — one per major domain (code project, database schema, documentation set, asset library)
- [ ] Integrations — VS Code extension, GitHub Action for `manifest verify` in CI, database-schema linters, documentation-site plugins
- [ ] Community topic vocabularies — optional taxonomies for common stacks and domains

---

## Contributing

The spec, skill, and MCP spec are the primary artifacts. PRs welcome for:

- Clarifications and typo fixes in the spec
- New examples under `examples/` — code, database, documentation, asset-library, IaC, and others
- Bindings for additional languages (Go, Rust) in the reference tooling
- Integrations with additional editors, publishing tools, database toolchains, and LLM frameworks

For larger changes (new top-level keys, protocol revisions), open a discussion first. Breaking changes require a new major version; additive changes to v1 go through PR review.

## License

MIT. Use it, fork it, embed it, ship it.

---

<div align="center">

**[Spec](https://manifestfile.com/v1/spec.md)** · **[Skill](https://manifestfile.com/v1/skill.md)** · **[MCP Server](https://manifestfile.com/v1/mcp-spec.md)** · **[Examples](./examples)** · **[Discussions](https://github.com/joshdoehla/manifest/discussions)**

**[Source: Spec](./manifest_spec.md)** · **[Source: Skill](./SKILL.md)** · **[Source: MCP Spec](./mcp_server_spec.md)**

*A spec is worth as much as the collections that adopt it. If this is useful, star the repo and tell someone.*

</div>
