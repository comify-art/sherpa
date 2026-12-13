import path from "node:path";
import type { Command } from "commander";
import {
  addReportCommand,
  emitOutput,
  ExitCode,
  SherpaError,
  type SherpaContext,
  type SherpaExtension,
} from "../../cli-core/index.js";
import { evaluateAgainstBaseline } from "./core.js";

export * from "./core.js";

export const evalExtension: SherpaExtension = {
  subject: "eval",
  summary: "Evaluate agent or round verdicts against a baseline round",
  register(group: Command, ctx: SherpaContext): void {
    addReportCommand(
      group,
      "run",
      "Compare StepVerdict[] against a baseline round in .sherpa/"
    )
      .requiredOption("--baseline <round>", "Baseline round number")
      .option("--verdicts <path>", "JSON file containing StepVerdict[]")
      .option("--round <n>", "Compare a recorded round number against baseline")
      .option(
        "--strict-pass",
        "Exit non-zero if any candidate step has FAIL even when matching baseline",
        false
      )
      .action(
        (opts: {
          baseline: string;
          verdicts?: string;
          round?: string;
          strictPass?: boolean;
        }) => {
          const baselineRound = Number(opts.baseline);
          if (!Number.isInteger(baselineRound) || baselineRound <= 0) {
            throw new SherpaError(
              `Invalid --baseline "${opts.baseline}". Expected a positive integer.`,
              ExitCode.USAGE,
              "INVALID_BASELINE"
            );
          }

          let targetRound: number | undefined;
          if (opts.round !== undefined) {
            targetRound = Number(opts.round);
            if (!Number.isInteger(targetRound) || targetRound <= 0) {
              throw new SherpaError(
                `Invalid --round "${opts.round}". Expected a positive integer.`,
                ExitCode.USAGE,
                "INVALID_ROUND"
              );
            }
          }

          const verdictsPath = opts.verdicts
            ? path.resolve(ctx.cwd, opts.verdicts)
            : undefined;

          const result = evaluateAgainstBaseline({
            baseDir: ctx.baseDir,
            baselineRound,
            targetRound,
            verdictsPath,
            strictPass: opts.strictPass,
          });

          emitOutput(ctx, result, (data) => {
            const lines = [
              `${data.ok ? "PASS" : "FAIL"}: eval against baseline round ${data.baselineRound} (${data.matched}/${data.totalBaseline} matched, ${data.regressions} regression(s), ${data.improvements} improvement(s), ${data.failingSteps} failing)`,
            ];
            for (const m of data.mismatches) {
              lines.push(
                `  [${m.kind.toUpperCase()}] ${m.stepId}: baseline=${m.baselineStatus}, actual=${m.actualStatus}${m.observed ? ` (${m.observed})` : ""}`
              );
            }
            return lines.join("\n");
          });

          if (!result.ok) {
            throw new SherpaError(
              `Eval failed against baseline round ${result.baselineRound} (${result.regressions} regression(s), ${result.mismatches.length} mismatch(es))`,
              ExitCode.ERROR,
              "EVAL_FAILED"
            );
          }
        }
      );
  },
};
