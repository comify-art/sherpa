# Sherpa — Build Queue (`todo-sherpa.md`)

**Reality:** All items (S1 to S7) done at `1.0.0` (2026-12-13). **Verified against:** `npm run type-check`, `npm test` (22/22), `npm run build`, and CLI `round record` / `eval run --baseline 1` on `samples/v2-modern-portal/` (2026-12-13).
**PRD:** [prd-sherpa.md](../specs/prd-sherpa.md) · **Extensions spec:** [prd-sherpa-extensions.md](../specs/prd-sherpa-extensions.md)

Ordered work items to stand up the `sherpa` CLI, store, `walk` vertical, and Playwright runner.

| Id | P | Area | After | Work | Gate |
|---|---|---|---|---|---|
| **S1** | **Done** (2026-12-11) | Repo & build | — | Initialize `package.json`, `tsconfig.json`, `commander` (14+), `marked`, and `esbuild`/`tsup` single-file `.mjs` bundle (`bin.sherpa`) | `npm run build` produces `dist/sherpa.mjs`; `node dist/sherpa.mjs --help` exits 0 |
| **S2** | **Done** (2026-12-11) | `src/cli-core/` | S1 | Implement `SherpaExtension` registry, `View`/`Author`/`Report`/`Lifecycle` `commandsGroup` helpers, standard flags (`--config`, `--env`, `--format text\|json`, `--output`, `--dry-run`, `--yes`, `--verbose`), structured logger, and exit codes | Unit tests in `tests/cli-core/` pass; `--format json` emits valid JSON |
| **S3** | **Done** (2026-12-11) | `src/extensions/walk/` | S2 | Implement `sherpa walk parse` (phase Markdown + setup people/hosts table → `Walk[]`, `PersonRole[]`) and `sherpa walk lint` (metadata, step/action/word limits, ≤2 concurrent windows, `Expect`, `Gate`, cross-phase uniqueness, table columns) | `sherpa walk parse --format json` and `sherpa walk lint` pass on `samples/` and fail on a planted defect |
| **S4** | **Done** (2026-12-11) | `src/store/` | S1 | Implement lightweight v1 history store (JSON/JSONL or SQLite) for round runs, `StepVerdict[]`, and `R<n>-F<k>` findings | Store unit tests pass: record round start, record verdicts, query 2-round stability |
| **S5** | **Done** (2026-12-11) | `src/extensions/walk/` | S3, S4 | Implement `sherpa round init --round <n> --env <e>` (generate Markdown round log from phase files) and `sherpa gate coverage` / `sherpa gate stable` | `sherpa round init --dry-run` renders expected round log; `gate coverage` matches `@W<n>.<s>` tags |
| **S6** | **Done** (2026-12-11) | `src/runners/playwright/` | S3 | Export reusable per-person `browser.newContext()` fixture reading `PersonRole[]` from `walk parse` (lazy-loaded via `src/runners/index.ts`) | Sample multi-context Playwright test passes with isolated cookies per `Person` |
| **S7** | **Done** (2026-12-13) | `src/extensions/eval/` + `round record` | S4, S5 | Implement `sherpa round record --round <n>` (ingest round Markdown log into `.sherpa/`) and `sherpa eval run --baseline <round>` comparing `StepVerdict[]` against prior round verdicts | Eval exits non-zero on a planted failing verdict and 0 when verdicts match baseline |

---

## Next Steps (Verification, Release & Adoption)

| Step | Mode | Area | Action / Command | Gate |
|---|---|---|---|---|
| **N1** | **Done** (2026-12-13) | `thuli` `v2-modern-portal` | Fix Round 1 findings (`R1-F1`–`R1-F4`: duplicate React, table sorting, Confirm button hierarchy, Sign-out confirmation copy) and start dev server on `:5473` | `npm run typecheck`, `npm run build`, and `http://localhost:5473` loads cleanly |
| **N2** | **Done** (2026-12-13) | `sherpa` (`v2-modern-portal`) | Run `node dist/sherpa.mjs --config samples/v2-modern-portal/sherpa.config.json walk lint` and `--env local round init --round 2` | `walk lint` passes (`5 walk(s), 18 step(s)`); `walk-round-2.md` created |
| **N3** | **Done** (2026-12-13) | `v2-modern-portal` Round 2 | Walk `http://localhost:5473` against [phase-1-portal.md](../../samples/v2-modern-portal/walks/phase-1-portal.md) and check off `walk-round-2.md` | All `W1.1`–`W5.2` pass (`18 PASS, 0 FAIL`) |
| **N4** | **Done** (2026-12-13) | `sherpa` store & eval | Run `round record --round 2` then `eval run --baseline 1 --round 2 --strict-pass` | `eval run` exits `0` (`15/18 matched, 0 regressions, 3 improvements, 0 failing`) |
| **N5** | **Done** (2026-12-13) | `v2-modern-portal` Round 3 | Run `round init --round 3 --env local`, walk `http://localhost:5473`, check off `walk-round-3.md`, then run `round record --round 3`, `eval run --baseline 2 --round 3 --strict-pass`, and `gate stable` | All 18 steps pass (`18 PASS, 0 FAIL`); `gate stable` lists all 18/18 gates (`W2.2`, `W3.3`, `W5.2` at 2 passes; all others at 3 passes) |
| **N6** | **Done** (2026-12-13) | `sherpa` Playwright specs | Write `@W1.1`–`@W5.2` Playwright specs in `samples/v2-modern-portal/tests/` using `@comify.art/sherpa/runners/playwright`, wire `testsDir`, and verify `gate coverage` | `gate coverage` reaches `18/18 (100%)` and `npm run type-check` / `npm test` pass |
| **N7** | **Done** (2026-12-13) | Run Playwright suite | Start `v2-modern-portal` on `:5473` and run `npx playwright test --config samples/v2-modern-portal/playwright.config.ts` | All 18 `@W<n>.<s>` Playwright tests pass against `:5473` (`18 passed (5.3s)`) |
| **N8** | **Manual** | npm & GitHub Release (`1.0.0`) | Push `murali-dev`, merge PR → `main`, run initial `npm publish --access public`, and configure OIDC Trusted Publisher per [publishing-and-dev-setup.md](../guides/publishing-and-dev-setup.md) | Package live on npmjs.com with Provenance badge enabled |
| **N9** | **Manual + Automated** | Downstream consumer adoption | In downstream projects (e.g. Synvya Store Walks after Round 4): wire `sherpa.config.json` per [workspace-adoption.md](../guides/workspace-adoption.md), split oversized walks, and enable `sherpa walk lint` + Playwright/eval gates | Consumer `walk lint`, `round init`, and `eval run` pass in downstream repo |
