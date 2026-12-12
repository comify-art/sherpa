# Sherpa — Build Queue (`todo-sherpa.md`)

**Reality:** Not started (2026-12-11).  
**PRD:** [prd-sherpa.md](../specs/prd-sherpa.md) · **Extensions spec:** [prd-sherpa-extensions.md](../specs/prd-sherpa-extensions.md)

Ordered work items to stand up the `sherpa` CLI, store, `walk` vertical, and Playwright runner.

| Id | P | Area | After | Work | Gate |
|---|---|---|---|---|---|
| **S1** | **P1** | Repo & build | — | Initialize `package.json`, `tsconfig.json`, `commander` (14+), `marked`, and `esbuild`/`tsup` single-file `.mjs` bundle (`bin.sherpa`) | `npm run build` produces `dist/sherpa.mjs`; `node dist/sherpa.mjs --help` exits 0 |
| **S2** | **P1** | `src/cli-core/` | S1 | Implement `SherpaExtension` registry, `View`/`Author`/`Report`/`Lifecycle` `commandsGroup` helpers, standard flags (`--config`, `--env`, `--format text\|json`, `--output`, `--dry-run`, `--yes`, `--verbose`), structured logger, and exit codes | Unit tests in `tests/cli-core/` pass; `--format json` emits valid JSON |
| **S3** | **P1** | `src/extensions/walk/` | S2 | Implement `sherpa walk parse` (phase Markdown + setup people/hosts table → `Walk[]`, `PersonRole[]`) and `sherpa walk lint` (metadata, step/action/word limits, ≤2 concurrent windows, `Expect`, `Gate`, cross-phase uniqueness, table columns) | `sherpa walk parse --format json` and `sherpa walk lint` pass on `samples/` and fail on a planted defect |
| **S4** | **P2** | `src/store/` | S1 | Implement lightweight v1 history store (JSON/JSONL or SQLite) for round runs, `StepVerdict[]`, and `R<n>-F<k>` findings | Store unit tests pass: record round start, record verdicts, query 2-round stability |
| **S5** | **P2** | `src/extensions/walk/` | S3, S4 | Implement `sherpa round init --round <n> --env <e>` (generate Markdown round log from phase files) and `sherpa gate coverage` / `sherpa gate stable` | `sherpa round init --dry-run` renders expected round log; `gate coverage` matches `@W<n>.<s>` tags |
| **S6** | **P2** | `src/runners/playwright/` | S3 | Export reusable per-person `browser.newContext()` fixture reading `PersonRole[]` from `walk parse` | Sample multi-context Playwright test passes with isolated cookies per `Person` |
| **S7** | **P3** | `src/runners/` + `eval` | S4, S5 | Implement `sherpa eval run --baseline <round>` comparing agent `StepVerdict[]` against prior round verdicts and fault-injected builds | Eval exits non-zero on a planted failing verdict and 0 when verdicts match baseline |
