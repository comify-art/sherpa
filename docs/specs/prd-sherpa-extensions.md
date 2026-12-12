# Sherpa Extensions — Adding Tools to the Collection (`prd-sherpa-extensions.md`)

**Status:** Proposed (2026-12-11)  
**Parent PRD:** [prd-sherpa.md](./prd-sherpa.md)

This spec defines how to author, register, and test a new vertical tool (subject extension) in **Sherpa (`sherpa`)** so every tool shares `@sherpa/cli-core`, `@sherpa/store`, config loading, and JSON composition.

---

## 1. When to Add a New Extension

Add a new extension when a workflow needs:
- A dedicated **subject** in `sherpa <subject> <verb>` (e.g., `walk`, `prose`, `queue`, `diagram`, `links`, `manifest`).
- Shared CLI flags (`--format text|json`, `--env`, `--output`, `--dry-run`, `--yes`, `--verbose`) and exit codes from `@sherpa/cli-core`.
- Optional persistence in `@sherpa/store` or typed JSON handoff to other extensions, CI gates, or AI agents.

If the capability is only a sub-operation of an existing subject (for example, a new lint rule inside `walk`), add it to that extension rather than creating a new top-level subject.

---

## 2. Extension Contract

Each in-tree extension lives at `src/extensions/<subject>/` (or as an external package `@sherpa/ext-<subject>`) and exports a `SherpaExtension`:

```ts
import type { Command } from "commander";

export interface SherpaContext {
  config: Record<string, unknown>; // validated section from sherpa.config.*
  env?: string;
  format: "text" | "json";
  dryRun: boolean;
  verbose: boolean;
  // Shared @sherpa/store & @sherpa/cli-core helpers injected here
}

export interface SherpaExtension {
  subject: string;                 // singular noun, e.g. "walk", "prose", "queue"
  summary: string;                 // one-line help description
  configKey?: string;              // key in sherpa.config.*, defaults to subject
  register(group: Command, ctx: SherpaContext): void;
}
```

### Surface Rules
1. **Subject + verb naming:** Register subcommands as `sherpa <subject> <verb>` (never `sherpa <verb>-<subject>`).
2. **Group headings:** Register every verb under one of four Commander `commandsGroup` headings in order:
   - `View — read-only:`
   - `Author — create and edit:`
   - `Report — aggregates and coverage:`
   - `Lifecycle — state transitions:`
3. **JSON-first output:** Every `View` and `Report` command must support `--format json` and emit a typed, documented payload (never force callers to parse tables).
4. **Loud failure:** Invalid config, missing files, or empty/unmatched selectors must exit non-zero with a clear error message.
5. **Project-agnostic:** Never hardcode repository names, hostnames, or credentials. Read paths, environments, and commands from `ctx.config`.

---

## 3. Recommended Folder Layout (`src/extensions/<subject>/`)

```text
src/extensions/<subject>/
├── index.ts        # Exports SherpaExtension + register()
├── schema.ts       # Config & output TypeScript types / validation
├── core.ts         # Pure logic (no Commander imports; unit-testable)
└── README.md       # Short usage + JSON output contract
```

Keeping `core.ts` free of Commander/CLI imports allows other extensions, Playwright fixtures, and tests to import the logic directly.

---

## 4. Definition of Done for a New Extension

1. **Pure core:** `core.ts` is unit-tested under `tests/extensions/<subject>/`.
2. **CLI & JSON:** `--format json` output schema is typed and tested; `--dry-run` is honored on any `Author` or `Lifecycle` command.
3. **Sample config:** Add or update a minimal example under `samples/` showing how a consumer project configures the extension.
4. **Docs & discovery:** Register the subject in `src/extensions/index.ts`, document it in `README.md` / `llms.txt`, and verify `sherpa <subject> --help` renders clean grouped headings.
