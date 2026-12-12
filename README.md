# Sherpa (`sherpa`)

A composable TypeScript/Node.js CLI framework, local history store, and runner platform for procedure-driven workflows—starting with structured browser walks, deterministic Playwright execution, and agent-based evaluations.

## Why Sherpa?

Teams that verify software through written procedures often end up with a cottage industry of disconnected scripts: one linter for Markdown, another script to seed environments, separate Playwright suites, and ad-hoc logs or AI prompts with no shared state.

Sherpa unifies those pieces in a single TypeScript/Node.js toolchain:
- **One CLI foundation (`@sherpa/cli-core`):** Consistent `<tool> <subject> <verb>` ergonomics, structured JSON/text output, and exit-code discipline that other domain CLIs can also adopt.
- **Composable vertical extensions (`@sherpa/extensions`):** Config-driven plugins (`walk`, `prose`, `queue`, `diagram`, `links`, `manifest`) that emit and consume typed JSON instead of scraping prose.
- **Local history store (`@sherpa/store`):** Tracks round runs, step verdicts, and findings over time so teams can see which gates are stable enough for deterministic automation and evaluate AI agents against prior human verdicts.
- **Runners that meet you where you are:** Supports human-walked procedures, isolated multi-context `@playwright/test` suites, and Playwright MCP agent runners side by side.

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
│   ├── internal/
│   │   └── todo-sherpa.md           # Build queue (S1 to S7)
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

## Status

Proposed (2026-12-11). Designed from the ground up to be project-agnostic and open-source ready. See [prd-sherpa.md](./docs/specs/prd-sherpa.md) for the architecture and data model.

## License

Licensed under the [Apache License, Version 2.0](./LICENSE).
