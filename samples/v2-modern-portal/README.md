# Sherpa Walks for `thuli` `v2-modern-portal`

**Target app:** [`comify-art/thuli` — `samples/v2-modern-portal`](https://github.com/comify-art/thuli/tree/main/samples/v2-modern-portal)  
**Sherpa config:** [sherpa.config.json](./sherpa.config.json)

This sample demonstrates how to use **Sherpa** to lint, parse, run, and evaluate browser walks against `thuli`'s 5-tab `v2-modern-portal` showcase (`1. Executive Dashboard`, `2. Data Table & CSV`, `3. Dialogs & Forms`, `4. Integrations`, `5. Turnkey Features`).

---

## 1. Files

- [sherpa.config.json](./sherpa.config.json) — Points `sherpa` at `./walks`, `./walks/rounds`, and the Vite dev server (`http://localhost:5173`).
- [walks/setup.md](./walks/setup.md) — People, roles, hosts, and local Vite startup command.
- [walks/phase-1-portal.md](./walks/phase-1-portal.md) — Five walks (`W1`–`W5`) covering every tab, modal, drawer, CSV/ICS export, form control, integration panel, and profile menu in `App.tsx`.

---

## 2. How to Use Sherpa with `v2-modern-portal`

### Step 1: Start `v2-modern-portal` locally
```bash
cd path/to/thuli/samples/v2-modern-portal
npm install
npm run dev   # serves http://localhost:5173
```

### Step 2: Lint and inspect the walks
From the `sherpa/` root:

```bash
# Validate walk structure, metadata, word counts, and Expect/Gate alignment
sherpa walk lint --config samples/v2-modern-portal/sherpa.config.json

# Export structured Walk[] + PersonRole[] JSON for scripts or AI agents
sherpa walk parse --config samples/v2-modern-portal/sherpa.config.json --format json
```

### Step 3: Pre-round drift check (AI agent)
Before starting a round, have an AI agent compare `sherpa walk parse --format json` against `thuli/samples/v2-modern-portal/src/App.tsx` and the running dev server to flag any label or component drift.

### Step 4: Initialize a round
```bash
sherpa round init --config samples/v2-modern-portal/sherpa.config.json --round 1 --env local
```
This writes `samples/v2-modern-portal/walks/rounds/v2-modern-portal-round-1.md` from `walks/phase-1-portal.md` and records the round start in `@sherpa/store`.

### Step 5: Walk, automate stable gates, and run evals
- **Human walk:** Follow [walks/phase-1-portal.md](./walks/phase-1-portal.md) in the browser and log any failed step as `R1-F<k>`.
- **Deterministic Playwright tests:** Tag specs with `@W1.1`–`@W5.2` using Sherpa's `browser.newContext()` fixture. Check coverage with:
  ```bash
  sherpa gate coverage --config samples/v2-modern-portal/sherpa.config.json
  ```
- **Agent execution & eval:** Run non-deterministic steps via Playwright MCP and verify agent verdicts against Round 1 human verdicts:
  ```bash
  sherpa eval run --config samples/v2-modern-portal/sherpa.config.json --baseline 1
  ```
