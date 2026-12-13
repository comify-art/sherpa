import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createSherpaProgram, ExitCode, runSherpaCli } from "../../../src/cli-core/index.js";
import { builtinExtensions } from "../../../src/extensions/index.js";
import { evaluateAgainstBaseline } from "../../../src/extensions/eval/core.js";
import { recordRoundFromLog } from "../../../src/extensions/walk/round-gate.js";
import { SherpaStore } from "../../../src/store/index.js";

function makeTempDir(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), "sherpa-eval-"));
}

describe("round record & eval run (S7)", () => {
  it("records verdicts and findings from a round Markdown log", () => {
    const dir = makeTempDir();
    const logPath = path.join(dir, "walk-round-1.md");
    fs.writeFileSync(
      logPath,
      `# Walk Round 1 (local)

- [x] \`W1.1\` — Open portal
- [ ] \`W1.2\` — Dismiss alert — **FAIL (\`R1-F1\`)**

## Findings

| Id | Step | Expected | Observed |
|---|---|---|---|
| R1-F1 | W1.2 | Alert closes | Alert stays visible |
`,
      "utf8"
    );

    const res = recordRoundFromLog({
      round: 1,
      baseDir: dir,
      filePath: logPath,
      dryRun: false,
    });
    expect(res.passCount).toBe(1);
    expect(res.failCount).toBe(1);
    expect(res.findings).toHaveLength(1);

    const store = new SherpaStore(dir);
    expect(store.getBaselineVerdicts(1)).toHaveLength(2);
    expect(store.listFindings(1)[0].id).toBe("R1-F1");
  });

  it("eval passes when verdicts match baseline and fails on a planted failing verdict", async () => {
    const dir = makeTempDir();
    const store = new SherpaStore(dir);
    store.recordRoundStart({ round: 1, env: "local", walkIds: ["W1"] });
    store.recordVerdicts(1, [
      { stepId: "W1.1", status: "PASS" },
      { stepId: "W1.2", status: "PASS" },
    ]);

    const matchingPath = path.join(dir, "matching.json");
    fs.writeFileSync(
      matchingPath,
      JSON.stringify([
        { stepId: "W1.1", status: "PASS" },
        { stepId: "W1.2", status: "PASS" },
      ]),
      "utf8"
    );

    const passEval = evaluateAgainstBaseline({
      baseDir: dir,
      baselineRound: 1,
      verdictsPath: matchingPath,
    });
    expect(passEval.ok).toBe(true);
    expect(passEval.matched).toBe(2);
    expect(passEval.regressions).toBe(0);

    const plantedFailPath = path.join(dir, "planted-fail.json");
    fs.writeFileSync(
      plantedFailPath,
      JSON.stringify([
        { stepId: "W1.1", status: "PASS" },
        { stepId: "W1.2", status: "FAIL", observed: "Button missing" },
      ]),
      "utf8"
    );

    const failEval = evaluateAgainstBaseline({
      baseDir: dir,
      baselineRound: 1,
      verdictsPath: plantedFailPath,
    });
    expect(failEval.ok).toBe(false);
    expect(failEval.regressions).toBe(1);

    const progPass = createSherpaProgram({ extensions: builtinExtensions, cwd: dir });
    const codePass = await runSherpaCli(progPass, [
      "node",
      "sherpa",
      "eval",
      "run",
      "--baseline",
      "1",
      "--verdicts",
      matchingPath,
    ]);
    expect(codePass).toBe(ExitCode.OK);

    const progFail = createSherpaProgram({ extensions: builtinExtensions, cwd: dir });
    const codeFail = await runSherpaCli(progFail, [
      "node",
      "sherpa",
      "eval",
      "run",
      "--baseline",
      "1",
      "--verdicts",
      plantedFailPath,
    ]);
    expect(codeFail).toBe(ExitCode.ERROR);
  });
});
