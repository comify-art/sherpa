import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { SherpaStore } from "../../src/store/index.js";

const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sherpa-store-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe("SherpaStore (.sherpa JSONL)", () => {
  it("records rounds, verdicts, and auto-numbered R<n>-F<k> findings", () => {
    const dir = makeTempDir();
    const store = new SherpaStore(dir);

    store.recordRoundStart({ round: 1, env: "local", walkIds: ["W1", "W2"] });
    store.recordVerdicts(1, [
      { stepId: "W1.1", status: "PASS" },
      { stepId: "W1.2", status: "FAIL", observed: "Button missing", findingId: "R1-F1" },
    ]);
    const f1 = store.recordFinding({
      round: 1,
      stepId: "W1.2",
      summary: "Save button missing",
      severity: "high",
    });
    const f2 = store.recordFinding({
      round: 1,
      stepId: "W2.1",
      summary: "Slow toast",
    });
    store.completeRound(1);

    expect(f1.id).toBe("R1-F1");
    expect(f2.id).toBe("R1-F2");
    expect(store.listFindings(1)).toHaveLength(2);

    const rounds = store.listRounds();
    expect(rounds).toHaveLength(1);
    expect(rounds[0].completedAt).toBeDefined();

    const baseline = store.getBaselineVerdicts(1);
    expect(baseline).toEqual([
      { stepId: "W1.1", status: "PASS" },
      {
        stepId: "W1.2",
        status: "FAIL",
        observed: "Button missing",
        findingId: "R1-F1",
      },
    ]);
  });

  it("queries 2-round stability accurately", () => {
    const dir = makeTempDir();
    const store = new SherpaStore(dir);

    store.recordRoundStart({ round: 1, env: "local" });
    store.recordVerdicts(1, [
      { stepId: "W1.1", status: "PASS" },
      { stepId: "W1.2", status: "PASS" },
      { stepId: "W2.1", status: "FAIL" },
    ]);
    expect(store.getStableGates()).toEqual([]);

    store.recordRoundStart({ round: 2, env: "local" });
    store.recordVerdicts(2, [
      { stepId: "W1.1", status: "PASS" },
      { stepId: "W1.2", status: "SKIP" },
      { stepId: "W2.1", status: "PASS" },
    ]);

    expect(store.getStableGates()).toEqual([
      { stepId: "W1.1", consecutivePasses: 2, rounds: [1, 2] },
    ]);

    store.recordRoundStart({ round: 3, env: "local" });
    store.recordVerdicts(3, [
      { stepId: "W1.1", status: "PASS" },
      { stepId: "W1.2", status: "PASS" },
      { stepId: "W2.1", status: "PASS" },
    ]);

    expect(store.getStableGates({ minRounds: 2 })).toEqual([
      { stepId: "W1.1", consecutivePasses: 3, rounds: [1, 2, 3] },
      { stepId: "W2.1", consecutivePasses: 2, rounds: [2, 3] },
    ]);
  });
});
