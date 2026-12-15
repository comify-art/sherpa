# Sherpa (`sherpa`) — Platform & Extension PRD

**Status:** Proposed (2026-12-11)

Sherpa is a **project-agnostic TypeScript/Node.js CLI framework, local history store, and runner platform**. It provides shared CLI infrastructure, a config-driven extension model, and composable runners for structured procedures—starting with **browser walks** (human-verified UI procedures, deterministic Playwright suites, and agent-based evaluations).

---

## 1. Platform Layers

```mermaid
flowchart TB
    CORE["<b>@sherpa/cli-core</b><br/>Commander 14+ · View/Author/Report/Lifecycle<br/>--format · --env · --output · --dry-run · exit codes"]
    STORE["<b>@sherpa/store</b><br/>SQLite / JSONL history<br/>rounds · verdicts · stability · eval baselines"]
    EXT["<b>@sherpa/extensions</b><br/>config-driven plugin registry<br/>walk · prose · queues · diagrams · links · manifest"]
    RUN["<b>Runners</b><br/>Playwright multi-context · Playwright MCP agent · shell hooks"]

    CORE --> EXT
    STORE --> EXT
    EXT --> RUN
```

### 1.1 Shared CLI Core (`@sherpa/cli-core`)
Reusable infrastructure beyond raw Commander, designed so both `sherpa` and external domain CLIs can build on the same foundation:
- **Command surface:** `<tool> <subject> <verb>` hierarchy with Commander 14+ `commandsGroup` registration under four standard headings: **View**, **Author**, **Report**, and **Lifecycle**.
- **Standard flags & pre-flight parsing:** `--config <path>`, `--env <name>`, `--format <text|json>`, `--output <file>`, `--dry-run`, `--yes`, `--verbose`, `--limit`/`--cursor`, plus pre-flight typed value and encoding normalization before any network or I/O call.
- **Output & error discipline:** Unified `text` (table/prose) and `json` renderers, structured logger, consistent exit codes, and loud failure on empty or invalid inputs.

### 1.2 Extension & Composition Model (`@sherpa/extensions`)
Vertical tools register as subject plugins (see [prd-sherpa-extensions.md](./prd-sherpa-extensions.md)) configured via `sherpa.config.json`:
- **First vertical (`walk`):** `sherpa walk`, `sherpa round`, `sherpa gate`, `sherpa eval`.
- **Additional document & repo subjects:** `prose` (controlled-English / stale-number lint), `queue` (work-queue shape), `diagram` (diagram lint), `links` (relative-link check), `manifest` (multi-repo workspace queries).
- **Composition:** Extensions emit and consume typed JSON (`Walk[]`, `Finding[]`, `StepVerdict[]`), so a `Makefile`, CI gate, Playwright suite, or AI agent can compose them without scraping prose.

### 1.3 Local State & History Store (`@sherpa/store`)
A lightweight embedded database (e.g., SQLite via `node:sqlite` or `better-sqlite3`) paired with Markdown export:
- Tracks **round runs, step verdicts (`PASS`/`FAIL`/`SKIP`), timings, and findings (`R<n>-F<k>`)** across rounds.
- Answers queries static Markdown logs alone cannot: *"Which gates passed 2+ consecutive rounds with no step edit?"* (promotion to deterministic tests) and *"What were last round's passing + failing verdicts?"* (eval baseline).
- Renders clean Markdown round logs (`rounds/<subject>-round-<n>.md`) for git history and human review.

---

## 2. First Vertical: Browser Walks (`walk` / `round` / `gate` / `eval`)

### 2.1 Command Surface

| Subject | Heading | Command | Purpose |
|---|---|---|---|
| `walk` | **View** | `sherpa walk parse [--phase <p>]` | Export structured `Walk[]` and `PersonRole[]` (`--format json`) |
| `walk` | **View** | `sherpa walk lint` | Enforce walk structure: metadata (`Persons`, `Needs`, `Leaves`), configurable `walks.maxStepsPerWalk` (10), `walks.maxActionsPerStep` (10), `walks.maxWindowsPerAction` (2), word limits, at most 2 concurrent browser windows, `Expect` per step, `Gate` match, cross-phase uniqueness, table column integrity |
| `round` | **Author** | `sherpa round init --round <n> --env <e> [--file <p>] [--header <p>]` | Generate round Markdown log (preserving `<!-- sherpa:walks:start -->` headers) and record round start in store |
| `round` | **Author** | `sherpa round record --round <n> [--file <p>]` | Ingest verdicts, findings, and open steps (`openCount` / `openSteps`), auto-creating the round start if absent |
| `round` | **Report** | `sherpa round report [--round <n>] [--summary]` | Print per-round summary (with optional `--summary` to omit per-step verdict lines) |
| `gate` | **Report** | `sherpa gate coverage` | Cross-check `W<n>.<s>` gates against `@W<n>.<s>` Playwright tags and scripted-check maps |
| `gate` | **Report** | `sherpa gate stable` | List gates eligible for deterministic automation (2+ clean rounds, no visual-only judgment) |
| `eval` | **Report** | `sherpa eval run --baseline <round>` | Compare agent `StepVerdict[]` against prior round verdicts and fault-injected builds |

### 2.2 Runners
1. **Round & environment hooks:** Project `Makefile` / shell hooks handle stack readiness, smokes, seeds, and cleanup, calling `sherpa round init` instead of maintaining a static walk table in a template.
2. **Deterministic browser runner (Playwright):**
   - `@playwright/test` in TypeScript; each `Person` / window (`A`, `B`, …) maps to an isolated `browser.newContext()`.
   - Shared fixture loads `PersonRole[]` from `sherpa walk parse --format json` keyed by `--env`.
   - Project-configured link helper (`getLink(role, kind)`) wraps local mailbox commands or test-inbox readers.
   - Standard `.spec.ts` files tagged by step ID (`{ tag: '@W21.1' }`)—no Markdown-to-code compiler required.
3. **Agent & eval runner:**
   - **Pre-round drift check:** Agent reads `sherpa walk parse --format json` + running app + UI source to flag label, button-order, or route drift before `round init`.
   - **Agent execution:** Drives **Playwright MCP** (or Chrome DevTools MCP) with isolated contexts per `Person`, emitting `StepVerdict[]`.
   - **Eval harness (`sherpa eval run`):** Compares verdicts against the store's baseline round and a fault-injected build (`FAULT=<step>`) to prove the agent catches failures.

---

## 3. Shared Data Model (TypeScript)

```ts
export interface PersonRole {
  role: string;
  hosts: Record<string, string>; // env -> address/account
  window: string;                // e.g. "A", "B (private)"
  linkSource?: string;           // command or inbox note
}

export interface WalkStep {
  walkId: string;                // e.g. "W29"
  stepNumber: number;            // e.g. 1
  title: string;
  actions: string[];             // imperative, <= 20 words each
  expect: string[];              // one or more assertions
}

export interface Walk {
  id: string;                    // e.g. "W29"
  title: string;
  phase: number;
  persons: string[];
  needs: string;
  leaves: string;
  designLink?: string;
  steps: WalkStep[];
}

export interface StepVerdict {
  stepId: string;                // e.g. "W29.1"
  status: "PASS" | "FAIL" | "SKIP";
  observed?: string;
  findingId?: string;            // e.g. "R4-F1"
}
```

---

## 4. Packaging & Performance

- **Single TS/JS chain:** Keeping `@sherpa/cli-core`, `@sherpa/store`, extensions, Playwright specs, and the eval runner in TypeScript eliminates schema drift and leverages `@playwright/test`'s multi-context isolation.
- **Avoid cold-start overhead:** Do not invoke `ts-node` from `Makefile` or CI gates. Bundle `sherpa` to a single `.mjs` entrypoint (e.g., via `esbuild` or `tsup`) or run with `tsx` / Node native type-stripping.
- **Standalone CI distribution:** Until published as a locked npm package, distribute the bundled `.mjs` into any repository whose CI runs `sherpa` without sibling checkouts.
