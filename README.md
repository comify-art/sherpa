# Sherpa (`sherpa`)

A composable TypeScript/Node.js CLI framework, local history store, and runner platform for procedure-driven workflows—starting with structured browser walks, deterministic Playwright execution, and agent-based evaluations.

## Why Sherpa?

Teams that verify software through written procedures often end up with a cottage industry of disconnected scripts: one linter for Markdown, another script to seed environments, separate Playwright suites, and ad-hoc logs or AI prompts with no shared state.

Sherpa unifies those pieces in a single TypeScript/Node.js toolchain:
- **One CLI foundation (`@comify.art/sherpa/cli-core`):** Consistent `<tool> <subject> <verb>` ergonomics, structured JSON/text output, and exit-code discipline that other domain CLIs can also adopt.
- **Composable vertical extensions (`@comify.art/sherpa/extensions`):** Config-driven plugins (`walk`, `round`, `gate`, `eval`, and extensible subjects) that emit and consume typed JSON instead of scraping prose.
- **Local history store (`@comify.art/sherpa/store`):** Zero-native-dependency JSONL store tracking round runs, step verdicts, and `R<n>-F<k>` findings over time so teams can see which gates are stable enough for deterministic automation and evaluate runs against prior baselines.
- **Runners that meet you where you are (`@comify.art/sherpa/runners/playwright`):** Supports human-walked procedures, lazy-loaded per-person `@playwright/test` browser contexts, and Playwright MCP agent runners side by side.

## Why the name *Sherpa*?

A **sherpa** guides an expedition through multi-stage terrain, carrying the heavy pack and keeping track of the route while the climbers focus on the judgment calls. Likewise, `sherpa` handles the mechanical weight of a walk—linting procedures, preparing round logs, isolating browser contexts, recording verdicts, and checking agent evals—so people can focus on product and UX judgment.

## Structure

```text
sherpa/
├── AGENTS.md                # Cross-agent instructions & engineering rules
├── CLAUDE.md                # Claude Code entrypoint (@AGENTS.md)
├── LICENSE                  # Apache License 2.0
├── README.md
├── llms.txt                 # AI-discoverable index of docs & skills
├── docs/
│   ├── guides/
│   │   ├── publishing-and-dev-setup.md # Dev, packaging & npm OIDC publish setup
│   │   └── workspace-adoption.md       # Multi-repo adoption & staged migration
│   └── specs/
│       ├── prd-sherpa.md            # Platform & extension architecture PRD
│       └── prd-sherpa-extensions.md # Spec for adding new tools/extensions
├── samples/
│   ├── sherpa.config.json           # Minimal example project configuration
│   ├── walks/phase-1-auth.md        # Minimal example phase walk file
│   └── v2-modern-portal/            # Sample walks & guide for thuli v2-modern-portal
├── skills/
│   └── sherpa-walks/        # Portable agent skill (SKILL.md)
├── src/
│   ├── cli-core/            # Shared Commander 14+ CLI infrastructure
│   ├── store/               # Local SQLite/JSONL state, verdicts & eval baselines
│   ├── extensions/          # Config-driven subject plugins (walk, prose, ...)
│   └── runners/             # Playwright multi-context & MCP agent runners
└── tests/
```

## Quick Start

Requires Node `>= 22.0.0`.

```bash
npm ci
npm run build
npm link          # optional: exposes global `sherpa` command

sherpa --help
sherpa --config samples/v2-modern-portal/sherpa.config.json walk lint
sherpa --config samples/v2-modern-portal/sherpa.config.json --dry-run --env local round init --round 1
```

See [publishing-and-dev-setup.md](./docs/guides/publishing-and-dev-setup.md) for SemVer bump scripts (`version:patch`, `version:minor`, `version:auto`) and npm OIDC publishing, and [workspace-adoption.md](./docs/guides/workspace-adoption.md) for adopting Sherpa in a multi-repo workspace.

## Status

Shipped (`1.0.0`, 2026-12-13). Project-agnostic and open-source ready (`cli-core`, `store`, `walk`/`round`/`gate`/`eval` extensions, and lazy-loaded `runners/playwright`). See [prd-sherpa.md](./docs/specs/prd-sherpa.md) for the architecture and data model.

## License

Licensed under the [Apache License, Version 2.0](./LICENSE).
