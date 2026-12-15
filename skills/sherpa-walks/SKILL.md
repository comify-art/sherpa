---
name: sherpa-walks
description: Use Sherpa (sherpa) to parse, lint, verify, and execute structured browser walks, check gate coverage, and run agent evals in a consumer project.
---

# Sherpa Browser Walks

Use this skill when working with structured browser walks in a project configured for `sherpa`.

## 1. Inspect and validate walks

- Parse walks into structured JSON before reading or automating them:
  ```bash
  sherpa walk parse --format json
  ```
- Lint walk files for required metadata (`Persons`, `Needs`, `Leaves`, `Expect`, `Gate`), configurable limits (`walks.maxStepsPerWalk`, `walks.maxActionsPerStep`, `walks.maxWindowsPerAction`), table column integrity, and cross-phase uniqueness:
  ```bash
  sherpa walk lint
  ```
- Check which gates are already covered by deterministic Playwright tests:
  ```bash
  sherpa gate coverage
  ```

## 2. Pre-round drift check

Before a round starts (`sherpa round init`), compare `sherpa walk parse --format json` against the running app and UI source:
1. Check screen routes, button labels, field names, and step order.
2. Report any step whose text no longer matches the screen so it can be updated **before** the round freezes walk text.

## 3. Execute walks as an agent

When running non-deterministic walk steps via a browser MCP (e.g., Playwright MCP or Chrome DevTools MCP):
1. Create **one isolated browser context per `Person` / window** (matching `PersonRole.window`) so cookies and sessions never collide.
2. Resolve environment hosts and link-fetch commands from `PersonRole` (`--env <local|staging>`).
3. Execute one `WalkStep` at a time and check every assertion in `expect[]`.
4. Emit structured `StepVerdict` records (`PASS`, `FAIL`, `SKIP`, plus `observed` on failure).
5. Record round logs (`round record` reports `openSteps` and auto-creates round start if missing), inspect summaries (`round report --round <n> --summary`), and verify agent accuracy against prior human verdicts and fault-injected builds:
   ```bash
   sherpa round init --round <n> --env <local|staging> [--file <path>] [--header <path>]
   sherpa round record --round <n> [--file <path>]
   sherpa round report --round <n> --summary
   sherpa eval run --baseline <round>
   ```
