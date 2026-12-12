# Adopting Sherpa in a Multi-Repo Workspace

**Status:** Proposed (2026-12-11)  
**Platform PRD:** [prd-sherpa.md](../specs/prd-sherpa.md)

This guide describes how a multi-repository workspace adopts **Sherpa (`sherpa`)** while keeping all generic tooling inside `sherpa/`.

---

## 1. Boundary: `sherpa/` vs Workspace Repos

```mermaid
flowchart LR
    SHERPA["<b>sherpa/</b><br/>@sherpa/cli-core · @sherpa/store<br/>@sherpa/extensions · runners"]
    WS["<b>workspace / playbook</b><br/>practices · config · make targets<br/>round orchestration scripts"]
    CLI["<b>cli/ (operator CLI)</b><br/>domain commands"]
    TEST["<b>testing/</b><br/>Playwright @W&lt;n&gt;.&lt;s&gt; specs<br/>link-fetcher adapter"]
    DOCS["<b>docs/</b><br/>walk Markdown · round logs"]

    SHERPA -->|shared CLI core| CLI
    SHERPA -->|walk lint · round init| WS
    SHERPA -->|walk parse · fixtures · eval| TEST
    WS -->|config & make targets| SHERPA
    WS -->|orchestrates| TEST
    DOCS -->|phase & setup MD| SHERPA
```

| Repo | Owns |
|---|---|
| `sherpa/` | `@sherpa/cli-core`, `@sherpa/store`, generic `@sherpa/extensions` (`walk`, `prose`, `queue`, `diagram`, `links`, `manifest`), Playwright/MCP runner abstractions |
| `workspace / playbook` | Process docs, `sherpa.config.json`, `Makefile` targets, round shell hooks, and legacy scripts until migrated |
| `cli/` | Domain commands; adopts `@sherpa/cli-core` for Commander 14+ `commandsGroup`, `--format`, `--env`, `--output`, `--dry-run`, and exit codes |
| `testing/` | Playwright specs tagged `@W<n>.<s>` + a `getLink()` adapter wrapping the project's local mailbox command |
| `docs/` | Walk phase files, setup table (`Role \| Local \| Staging \| Window \| Link source`), and round logs |

---

## 2. Workspace Enablers

1. **Configuration & Make targets:** Add `sherpa.config.json` pointing to the walk folder, setup file, rounds directory, and environments. Wire `sherpa round init` into the round-start script (retiring hand-maintained walk tables in round templates) and expose `sherpa walk lint` / `sherpa walk parse` as `make` targets.
2. **Unified setup table:** Keep one `Role | Local | Staging | Window | Link source` table in the walks setup doc so `sherpa walk parse` has a single source of truth.
3. **CI distribution:** If a repository's CI runs `sherpa walk lint` without sibling checkouts, copy the bundled `.mjs` entrypoint into that repository.
4. **Playwright & evals:** Wire `testing/` to Sherpa's per-person `browser.newContext()` fixture, tag deterministic specs `@W<n>.<s>` for `sherpa gate coverage`, and run `sherpa eval run` against prior round verdicts and fault-injected builds.

---

## 3. Staged Migration of Legacy Checkers

Do not rewrite existing tools in one pass. Migrate in four stages so each step delivers value and keeps builds green:

| Stage | Scope | What moves / changes | Trigger |
|---|---|---|---|
| **Stage 1 — Foundation & Walks** | `@sherpa/cli-core`, `@sherpa/store`, `walk` vertical | Build `sherpa walk`, `round`, `gate`, `eval` and bundle `.mjs` for `make` targets | First walk-tooling adoption |
| **Stage 2 — CLI Core Adoption** | `cli/` (operator CLI) | Adopt `@sherpa/cli-core` for Commander 14+ `commandsGroup`, `--format`, `--env`, `--output`, `--dry-run`, and exit codes | Next `cli/` surface refactor |
| **Stage 3 — Markdown Checkers** | Playbook/doc linters | Migrate queue, diagram, decision-index, neutrality, and prose checkers into `sherpa` extensions sharing one Markdown AST parser | When each checker is next edited |
| **Stage 4 — Docs, UI & Manifest** | Link/UI/manifest scripts | Migrate link, reality, brand, manifest, and UI rule scripts into `sherpa`; retire legacy Python/Bash wrappers | After Stage 3 stabilizes |
