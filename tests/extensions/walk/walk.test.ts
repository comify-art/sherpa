import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  computeGateCoverage,
  getRoundReport,
  initRound,
  lintWalks,
  parsePhaseMarkdown,
  parseSetupMarkdown,
  parseWalksFromDirectory,
  queryStableGates,
  recordRoundFromLog,
  resolveWalksConfig,
} from "../../../src/extensions/walk/index.js";
import { SherpaStore } from "../../../src/store/index.js";

const REPO_ROOT = path.resolve(import.meta.dirname, "../../..");
const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sherpa-walk-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe("walk parse & lint", () => {
  it("parses and lints samples/walks cleanly", () => {
    const parsed = parseWalksFromDirectory({
      dir: path.join(REPO_ROOT, "samples/walks"),
    });
    expect(parsed.walks).toHaveLength(1);
    expect(parsed.walks[0].id).toBe("W1");
    expect(parsed.walks[0].steps).toHaveLength(2);

    const lint = lintWalks(parsed);
    expect(lint.ok).toBe(true);
    expect(lint.errorCount).toBe(0);
  });

  it("parses and lints samples/v2-modern-portal/walks cleanly", () => {
    const parsed = parseWalksFromDirectory({
      dir: path.join(REPO_ROOT, "samples/v2-modern-portal/walks"),
      setupPath: path.join(REPO_ROOT, "samples/v2-modern-portal/walks/setup.md"),
    });
    expect(parsed.people).toHaveLength(1);
    expect(parsed.people[0].role).toBe("Admin");
    expect(parsed.people[0].window).toBe("A");
    expect(parsed.walks).toHaveLength(5);

    const lint = lintWalks(parsed);
    expect(lint.ok).toBe(true);
    expect(lint.errorCount).toBe(0);
  });

  it("fails lint on planted defects (missing metadata, >2 windows, >20 words, missing Expect, Gate mismatch, duplicate ID)", () => {
    const badPhase1 = `# Phase 1 — Bad Walks

**Walks:** W1, W2

## W1 — Too many windows and long action

**Persons:** Owner (window A) · Member (window B) · Auditor (window C)
**Needs:** owner is signed in.

1. **First step.**
   1. This action intentionally contains way more than twenty procedural words so that the word limit linter rule triggers an error immediately.
   **Expect:** something happens.
2. **Second step.**
   1. Click save.

**Gate:** each Expect line of step 1 holds.

## W2 — Duplicate

**Persons:** Owner (window A)
**Needs:** ready.
**Leaves:** done.

1. **Do thing.**
   1. Click ok.
   **Expect:** ok shows.

**Gate:** each Expect line of step 1 holds.
`;

    const badPhase2 = `# Phase 2 — Duplicate ID

## W2 — Collides with Phase 1

**Persons:** Owner (window A)
**Needs:** ready.
**Leaves:** done.

1. **Do other thing.**
   1. Click ok.
   **Expect:** ok shows.

**Gate:** each Expect line of step 1 holds.
`;

    const p1 = parsePhaseMarkdown(badPhase1, "phase-1.md");
    const p2 = parsePhaseMarkdown(badPhase2, "phase-2.md");

    const lint = lintWalks({
      walks: [...p1.walks, ...p2.walks],
      people: [],
      phases: [p1.phase, p2.phase],
    });

    expect(lint.ok).toBe(false);
    const rules = new Set(lint.diagnostics.map((d) => d.rule));
    expect(rules.has("required-metadata")).toBe(true); // missing Leaves on W1
    expect(rules.has("max-concurrent-windows")).toBe(true); // 3 windows
    expect(rules.has("action-word-limit")).toBe(true); // >20 words
    expect(rules.has("expect-required")).toBe(true); // step 2 missing Expect
    expect(rules.has("gate-match")).toBe(true); // Gate says step 1, walk has 1 and 2
    expect(rules.has("unique-walk-id")).toBe(true); // W2 duplicated
  });

  it("detects malformed setup table columns", () => {
    const badSetup = `## People and Hosts

| Role | Local |
|---|---|
| Admin | http://localhost:5173 |
`;
    const parsed = parseSetupMarkdown(badSetup);
    expect(parsed.issues.length).toBeGreaterThan(0);
    const lint = lintWalks({
      walks: [],
      people: parsed.people,
      phases: [],
      setupIssues: parsed.issues,
    });
    expect(lint.ok).toBe(false);
    expect(lint.diagnostics.some((d) => d.rule === "setup-table-integrity")).toBe(
      true
    );
  });

  it("parses phase number from prefixed H1 headings and filename fallback", () => {
    const prefixed = `# Project walks, phase 3 — Staff — \`project-walks-3-staff.md\`

**Walks:** W21

## W21 — Profile (\`account\`)

**Persons:** Owner (window A).
**Needs:** Seeded profile.
**Leaves:** Profile restored.

1. **Load Profile**
   1. Open Account.
   **Expect:** Five sections show.

**Gate:**
1. Profile loads cleanly.
`;
    const parsedPrefixed = parsePhaseMarkdown(prefixed, "project-walks-3-staff.md");
    expect(parsedPrefixed.phase.phase).toBe(3);
    expect(parsedPrefixed.phase.title).toBe("Staff");
    expect(parsedPrefixed.walks[0].phase).toBe(3);

    const filenameFallback = `# Staff Walks

## W29 — Users (\`account\`)

**Persons:** Owner (window A).
**Needs:** Seeded store.
**Leaves:** Clean.

1. **Open Users**
   1. Open Users.
   **Expect:** Owner row shows.

**Gate:**
1. Users loads.
`;
    const parsedFallback = parsePhaseMarkdown(filenameFallback, "walks-3-staff.md");
    expect(parsedFallback.phase.phase).toBe(3);
    expect(parsedFallback.walks[0].phase).toBe(3);
  });

  it("supports multi-table setup.md, annotated Walks/Persons headers, and multi-line Gate blocks", () => {
    const setupMd = `## 1. People and hosts

| Role | Local | Staging | Window | Link source |
|---|---|---|---|---|
| Store owner | owner@local.test | owner@staging.test | A | Password |
| Active buyer | buyer@local.test | buyer@staging.test | B | Magic link |

| App | Local | Staging |
|---|---|---|
| app | http://localhost:5173 | https://staging.test |
`;
    const parsedSetup = parseSetupMarkdown(setupMd);
    expect(parsedSetup.issues).toHaveLength(0);
    expect(parsedSetup.people).toHaveLength(2);

    const phaseMd = `# Phase 1 — Storefront

**Walks:** W1 (steps 1 to 2), W2.

## W1 — Home (\`app\`)

**Persons:** Store owner (window A); Active buyer (\`buyer@local.test\`, window B).
**Needs:** Running app.
**Leaves:** Clean.

1. **Open home**
   1. Owner (A): Open home page.
   **Expect:** Title renders.

**Gate:**
1. Home renders cleanly.
`;
    const parsedPhase = parsePhaseMarkdown(phaseMd, "phase-1.md");
    expect(parsedPhase.phase.declaredWalks).toEqual(["W1", "W2"]);
    expect(parsedPhase.walks[0].persons).toEqual([
      "Store owner (window A)",
      "Active buyer (`buyer@local.test`, window B)",
    ]);
    expect(parsedPhase.walks[0].gate).toContain("1. Home renders cleanly.");

    const lint = lintWalks({
      walks: parsedPhase.walks,
      people: parsedSetup.people,
      phases: [{ ...parsedPhase.phase, declaredWalks: ["W1"] }],
      setupIssues: parsedSetup.issues,
    });
    expect(lint.ok).toBe(true);
  });
});

describe("round init & gate coverage/stable", () => {
  it("initRound supports dry-run and real write + store recording", () => {
    const dir = makeTempDir();
    const roundsDir = path.join(dir, "rounds");
    const parsed = parseWalksFromDirectory({
      dir: path.join(REPO_ROOT, "samples/walks"),
    });

    const dry = initRound({
      round: 1,
      env: "local",
      project: "sample",
      baseDir: dir,
      roundsDir,
      parsed,
      dryRun: true,
    });
    expect(dry.dryRun).toBe(true);
    expect(dry.content).toContain("# Walk Round 1 (local)");
    expect(dry.content).toMatch(
      /^- \*\*Started:\*\* \d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2} \(.+\)$/m
    );
    expect(dry.content).toContain("`W1.1`");
    expect(fs.existsSync(dry.filePath)).toBe(false);
    expect(fs.existsSync(path.join(dir, ".sherpa"))).toBe(false);

    const real = initRound({
      round: 1,
      env: "local",
      project: "sample",
      baseDir: dir,
      roundsDir,
      parsed,
      dryRun: false,
    });
    expect(fs.existsSync(real.filePath)).toBe(true);
    const store = new SherpaStore(dir);
    expect(store.listRounds("walk")).toHaveLength(1);
    expect(store.listRounds("walk")[0].env).toBe("local");
  });

  it("computeGateCoverage matches @W<n>.<s> tags in test files", () => {
    const dir = makeTempDir();
    const testFile = path.join(dir, "auth.spec.ts");
    fs.writeFileSync(
      testFile,
      `test("invite", { tag: "@W1.1" }, async () => {});\n`
    );

    const parsed = parseWalksFromDirectory({
      dir: path.join(REPO_ROOT, "samples/walks"),
    });
    const cov = computeGateCoverage({ parsed, testsDir: dir });
    expect(cov.total).toBe(2);
    expect(cov.coveredCount).toBe(1);
    expect(cov.uncoveredCount).toBe(1);
    expect(cov.coveragePercent).toBe(50);
    expect(cov.gates.find((g) => g.gateId === "W1.1")?.covered).toBe(true);
    expect(cov.gates.find((g) => g.gateId === "W1.2")?.covered).toBe(false);
  });

  it("queryStableGates returns gates with 2+ consecutive passes", () => {
    const dir = makeTempDir();
    const store = new SherpaStore(dir);
    store.recordRoundStart({ round: 1, env: "local" });
    store.recordVerdicts(1, [
      { stepId: "W1.1", status: "PASS" },
      { stepId: "W1.2", status: "FAIL", findingId: "R1-F1" },
    ]);
    store.recordRoundStart({ round: 2, env: "local" });
    store.recordVerdicts(2, [
      { stepId: "W1.1", status: "PASS" },
      { stepId: "W1.2", status: "PASS" },
    ]);

    const res = queryStableGates({ baseDir: dir, minRounds: 2 });
    expect(res.stableGates).toEqual([
      { stepId: "W1.1", consecutivePasses: 2, rounds: [1, 2] },
    ]);
  });

  it("getRoundReport summarizes all rounds and details a single round", () => {
    const dir = makeTempDir();
    const store = new SherpaStore(dir);
    store.recordRoundStart({ round: 1, env: "local" });
    store.recordVerdicts(1, [
      { stepId: "W1.1", status: "PASS" },
      { stepId: "W1.2", status: "FAIL", findingId: "R1-F1" },
    ]);
    store.recordFinding({ round: 1, stepId: "W1.2", summary: "Banner stayed visible" });
    store.recordRoundStart({ round: 2, env: "local" });
    store.recordVerdicts(2, [
      { stepId: "W1.1", status: "PASS" },
      { stepId: "W1.2", status: "PASS" },
    ]);

    const all = getRoundReport({ baseDir: dir });
    expect(all.rounds).toHaveLength(2);
    expect(all.rounds[0]).toMatchObject({
      round: 1,
      passCount: 1,
      failCount: 1,
      totalSteps: 2,
    });
    expect(all.rounds[0].findings).toHaveLength(1);
    expect(all.rounds[0].verdicts).toBeUndefined();

    const single = getRoundReport({ baseDir: dir, round: 1 });
    expect(single.rounds).toHaveLength(1);
    expect(single.rounds[0].verdicts).toHaveLength(2);

    expect(() => getRoundReport({ baseDir: dir, round: 99 })).toThrow(
      /No recorded data found for round 99/
    );
  });

  it("stops gate block at ## Changes and passes gate-match", () => {
    const md = [
      "# Phase 1 — Demo",
      "**Walks:** W1",
      "",
      "## W1 — Flow",
      "**Persons:** User (window A)",
      "**Needs:** Signed in",
      "**Leaves:** Saved",
      "",
      "1. **Open.**",
      "   1. Click open",
      "   **Expect:** Page opens",
      "",
      "**Gate:** step 1",
      "",
      "## Changes",
      "",
      "- Updated step 2 and step 3 notes",
    ].join("\n");

    const parsed = parsePhaseMarkdown(md, "phase-1.md");
    expect(parsed.walks[0].gate).toBe("step 1");
    const lint = lintWalks({
      walks: parsed.walks,
      people: [{ role: "User", hosts: {}, window: "A" }],
      phases: [parsed.phase],
    });
    expect(lint.ok).toBe(true);
  });

  it("enforces maxActionsPerStep, maxWindowsPerAction, maxStepsPerWalk, and table-column-count", () => {
    const dir = makeTempDir();
    const cfg = resolveWalksConfig(
      {
        walks: {
          dir: "walks",
          maxStepsPerWalk: 2,
          maxActionsPerStep: 2,
          maxWindowsPerAction: 1,
        },
      },
      dir
    );
    expect(cfg.maxStepsPerWalk).toBe(2);
    expect(cfg.maxActionsPerStep).toBe(2);
    expect(cfg.maxWindowsPerAction).toBe(1);

    const md = [
      "# Phase 1 — Limits",
      "**Walks:** W1",
      "",
      "| Col A | Col B |",
      "|---|---|",
      "| only-one-cell |",
      "",
      "## W1 — Limits",
      "**Persons:** User (window A)",
      "**Needs:** Ready",
      "**Leaves:** Done",
      "",
      "1. **Too many actions and windows.**",
      "   1. Open window A and window B",
      "   2. Second action",
      "   3. Third action",
      "   **Expect:** Fails lint",
      "",
      "**Gate:** step 1",
    ].join("\n");

    const parsed = parsePhaseMarkdown(md, "phase-1.md");
    const lint = lintWalks(
      {
        walks: parsed.walks,
        people: [{ role: "User", hosts: {}, window: "A" }],
        phases: [parsed.phase],
      },
      {
        maxStepsPerWalk: cfg.maxStepsPerWalk,
        maxActionsPerStep: cfg.maxActionsPerStep,
        maxWindowsPerAction: cfg.maxWindowsPerAction,
      }
    );
    const rules = lint.diagnostics.map((d) => d.rule);
    expect(rules).toContain("table-column-count");
    expect(rules).toContain("max-actions");
    expect(rules).toContain("max-action-windows");
  });

  it("initRound supports custom filePath/header and preserves header marker, recordRoundFromLog reports openSteps and auto-starts round, and getRoundReport supports summary", () => {
    const dir = makeTempDir();
    const customLog = path.join(dir, "custom-round.md");
    const header = "# Custom Store Walks\n\n<!-- sherpa:walks:start -->";

    const parsed = parseWalksFromDirectory({
      dir: path.join(REPO_ROOT, "samples/walks"),
    });

    const initRes = initRound({
      round: 3,
      env: "staging",
      baseDir: dir,
      roundsDir: path.join(dir, "rounds"),
      filePath: customLog,
      header,
      parsed,
      dryRun: false,
    });
    expect(initRes.filePath).toBe(customLog);
    expect(fs.readFileSync(customLog, "utf8")).toContain("# Custom Store Walks");

    // Re-init without explicit header preserves content up to <!-- sherpa:walks:start -->
    const reInitRes = initRound({
      round: 3,
      env: "staging",
      baseDir: dir,
      roundsDir: path.join(dir, "rounds"),
      filePath: customLog,
      parsed,
      dryRun: true,
    });
    expect(reInitRes.content).toContain("# Custom Store Walks");

    // Record round 4 directly from a log with no prior recordRoundStart in store
    const round4Log = path.join(dir, "r4.md");
    fs.writeFileSync(
      round4Log,
      [
        "# Walk Round 4 (local)",
        "",
        "- **Environment:** local",
        "- **Started:** 2026-12-14 10:00",
        "",
        "## W1 — Flow",
        "- **Steps:**",
        "  - [x] `W1.1` — Step one",
        "  - [ ] `W1.2` — Step two (left open)",
        "  - [ ] `W1.3` — Step three — SKIP",
      ].join("\n"),
      "utf8"
    );

    const rec = recordRoundFromLog({
      round: 4,
      baseDir: dir,
      filePath: round4Log,
      dryRun: false,
    });
    expect(rec.passCount).toBe(1);
    expect(rec.skipCount).toBe(1);
    expect(rec.openCount).toBe(1);
    expect(rec.openSteps).toEqual(["W1.2"]);

    const summaryReport = getRoundReport({ baseDir: dir, round: 4, summary: true });
    expect(summaryReport.rounds[0].round).toBe(4);
    expect(summaryReport.rounds[0].verdicts).toBeUndefined();
  });
});
