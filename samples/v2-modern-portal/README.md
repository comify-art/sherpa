# Sherpa Walks for `thuli` `v2-modern-portal`

**Target app:** [`comify-art/thuli` — `samples/v2-modern-portal`](https://github.com/comify-art/thuli/tree/main/samples/v2-modern-portal)  
**Sherpa config:** [sherpa.config.json](./sherpa.config.json)

This sample demonstrates how to use **Sherpa** to lint, parse, run, and evaluate browser walks against `thuli`'s 5-tab `v2-modern-portal` showcase (`1. Executive Dashboard`, `2. Data Table & CSV`, `3. Dialogs & Forms`, `4. Integrations`, `5. Turnkey Features`).

---

## 1. Files

- [sherpa.config.json](./sherpa.config.json) — Points `sherpa` at `./walks`, `./walks/rounds`, and the Vite dev server (`http://localhost:5473`).
- [walks/setup.md](./walks/setup.md) — People, roles, hosts, and local Vite startup command.
- [walks/phase-1-portal.md](./walks/phase-1-portal.md) — Five walks (`W1`–`W5`) covering every tab, modal, drawer, CSV/ICS export, form control, integration panel, and profile menu in `App.tsx`.

---

## 2. How to Use Sherpa with `v2-modern-portal`

### Step 0: Build Sherpa
From the `sherpa/` root (requires Node `>= 22.0.0`):
```bash
npm ci
npm run build
# Install Playwright browser once if running automated Playwright specs (N7)
npx playwright install chromium
# Optional: link `sherpa` globally, or run `node dist/sherpa.mjs` directly
npm link
```

### Step 1: Start `v2-modern-portal` locally
```bash
cd path/to/thuli/samples/v2-modern-portal
npm install
npm run dev -- --port 5473   # serves http://localhost:5473
```

### Step 2: Lint and inspect the walks
From the `sherpa/` root (replace `node dist/sherpa.mjs` with `sherpa` if linked):

```bash
# Validate walk structure, metadata, word counts, and Expect/Gate alignment
node dist/sherpa.mjs --config samples/v2-modern-portal/sherpa.config.json walk lint

# Export structured Walk[] + PersonRole[] JSON for scripts or AI agents
node dist/sherpa.mjs --config samples/v2-modern-portal/sherpa.config.json --format json walk parse
```

### Step 3: Pre-round drift check (AI agent)
Before starting a round, have an AI agent compare `walk parse --format json` against `thuli/samples/v2-modern-portal/src/App.tsx` and the running dev server to flag any label or component drift.

### Step 4: Initialize a round
```bash
# Preview the generated round log without writing files or .sherpa/
node dist/sherpa.mjs --config samples/v2-modern-portal/sherpa.config.json --dry-run --env local round init --round 1

# Write the round log and record round start in .sherpa/
node dist/sherpa.mjs --config samples/v2-modern-portal/sherpa.config.json --env local round init --round 1
```
This writes `samples/v2-modern-portal/walks/rounds/v2-modern-portal-round-1.md` from `walks/phase-1-portal.md` and records the round start in `.sherpa/`.

### Step 5: Walk, automate stable gates, and run evals
- **Human walk:** Follow [walks/phase-1-portal.md](./walks/phase-1-portal.md) in the browser and log any failed step as `R1-F<k>`.
- **Deterministic Playwright tests:** Specs live in `samples/v2-modern-portal/tests/portal-walks.spec.ts` tagged `@W1.1`–`@W5.2` using Sherpa's `browser.newContext()` fixture (`@comify.art/sherpa/runners/playwright`). Run tests and check coverage/stability with:
  ```bash
  npx playwright test --config samples/v2-modern-portal/playwright.config.ts
  node dist/sherpa.mjs --config samples/v2-modern-portal/sherpa.config.json gate coverage
  node dist/sherpa.mjs --config samples/v2-modern-portal/sherpa.config.json gate stable
  ```
- **Record verdicts & run evals:** Ingest a completed round log into `.sherpa/` and compare against a baseline round (or an agent `--verdicts <file>` JSON):
  ```bash
  node dist/sherpa.mjs --config samples/v2-modern-portal/sherpa.config.json round record --round 1
  node dist/sherpa.mjs --config samples/v2-modern-portal/sherpa.config.json eval run --baseline 1 --round 2 --strict-pass
  ```
