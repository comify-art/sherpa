# AGENTS.md — Sherpa

Instructions for AI coding and browser-testing agents working in or consuming `sherpa`.

## What this repository is

**Sherpa (`sherpa`)** is a project-agnostic TypeScript/Node.js CLI framework, local history store, and runner platform for procedure-driven workflows—starting with browser walks (`walk`, `round`, `gate`, `eval`).

Read [docs/specs/prd-sherpa.md](./docs/specs/prd-sherpa.md) before designing or implementing modules.

## Repository layout

- `docs/specs/prd-sherpa.md` — Platform architecture, CLI surface, and shared TypeScript types.
- `docs/specs/prd-sherpa-extensions.md` — Spec for authoring and registering new vertical extensions.
- `samples/` — Example `sherpa.config.json` and phase walk Markdown for consumer projects.
- `src/cli-core/` — Reusable Commander 14+ CLI infrastructure (`View` / `Author` / `Report` / `Lifecycle` command groups, `--env`, `--format text|json`, `--output`, `--dry-run`, `--yes`, `--verbose`, exit codes).
- `src/store/` — Embedded local store (SQLite/JSONL) for rounds, `StepVerdict` history, `R<n>-F<k>` findings, stability tracking, and eval baselines.
- `src/extensions/` — Config-driven subject plugins (`walk`, `prose`, `queue`, `diagram`, `links`, `manifest`).
- `src/runners/` — Playwright multi-context runner and Playwright MCP agent/eval runner.
- `skills/sherpa-walks/SKILL.md` — Portable agent skill for using `sherpa` in consumer projects.
- `tests/` — Unit and integration tests.

## Engineering rules

1. **Project-agnostic core:** Never hardcode consumer repository names, URLs, or credentials in `sherpa/`. All project specifics come from config (`sherpa.config.*` or `project.toml`).
2. **Single TS/JS chain:** Keep `@sherpa/cli-core`, `@sherpa/store`, extensions, and runners in TypeScript.
3. **Fast CLI startup:** Never rely on `ts-node` for `Makefile` or CI invocations; bundle CLI entrypoints to `.mjs` (e.g., via `esbuild`/`tsup`).
4. **CLI surface discipline:** Every command follows `<tool> <subject> <verb>`, groups subcommands under `View` / `Author` / `Report` / `Lifecycle`, supports `--format json`, and fails loudly on invalid input.
5. **Typed JSON contracts:** Extensions communicate via `Walk`, `WalkStep`, `PersonRole`, and `StepVerdict` rather than prose scraping.

## Using Sherpa from a consumer project (AI agents)

- **Pre-round drift check:** Run `sherpa walk parse --format json` and compare each step's UI labels, routes, and button order against the target app before a round starts.
- **Lint & coverage:** Run `sherpa walk lint` and `sherpa gate coverage` in CI or before committing walk changes.
- **Agent execution & evals:** Drive isolated browser contexts per `Person` (one context per window), emit `StepVerdict[]`, and verify agent accuracy with `sherpa eval run --baseline <round>`.
- See [skills/sherpa-walks/SKILL.md](./skills/sherpa-walks/SKILL.md) for the step-by-step workflow.
