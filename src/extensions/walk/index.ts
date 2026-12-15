import fs from "node:fs";
import path from "node:path";
import type { Command } from "commander";
import {
  addAuthorCommand,
  addReportCommand,
  addViewCommand,
  emitOutput,
  ExitCode,
  SherpaError,
  type SherpaContext,
  type SherpaExtension,
} from "../../cli-core/index.js";
import {
  lintWalks,
  parseWalksFromDirectory,
  resolveWalksConfig,
} from "./core.js";
import {
  computeGateCoverage,
  getRoundReport,
  initRound,
  queryStableGates,
  recordRoundFromLog,
} from "./round-gate.js";
import type { WalkLintResult, WalkParseResult } from "./schema.js";

export * from "./schema.js";
export * from "./core.js";
export * from "./round-gate.js";

function getMaxProceduralWords(ctx: SherpaContext): number {
  const prose = ctx.config.prose;
  if (
    prose &&
    typeof prose === "object" &&
    !Array.isArray(prose) &&
    typeof (prose as Record<string, unknown>).maxProceduralWords === "number"
  ) {
    return (prose as Record<string, unknown>).maxProceduralWords as number;
  }
  return 20;
}

export const walkExtension: SherpaExtension = {
  subject: "walk",
  summary: "Parse and lint structured browser walk procedures",
  configKey: "walks",
  register(group: Command, ctx: SherpaContext): void {
    addViewCommand(group, "parse", "Export structured Walk[] and PersonRole[]")
      .option("--phase <n>", "Filter to a specific phase number")
      .action((opts: { phase?: string }) => {
        const walksCfg = resolveWalksConfig(ctx.config, ctx.baseDir, ctx.cwd);
        let phaseFilter: number | undefined;
        if (opts.phase !== undefined) {
          phaseFilter = Number(opts.phase);
          if (!Number.isInteger(phaseFilter) || phaseFilter <= 0) {
            throw new SherpaError(
              `Invalid --phase "${opts.phase}". Expected a positive integer.`,
              ExitCode.USAGE,
              "INVALID_PHASE"
            );
          }
        }

        const result: WalkParseResult = parseWalksFromDirectory({
          dir: walksCfg.dir!,
          setupPath: walksCfg.setup,
          phaseFilter,
        });

        emitOutput(ctx, result, (data) => {
          const lines: string[] = [
            `Parsed ${data.walks.length} walk(s), ${data.people.length} person role(s)`,
          ];
          for (const w of data.walks) {
            lines.push(
              `  ${w.id} (Phase ${w.phase}): ${w.title} [${w.steps.length} step(s)]`
            );
          }
          return lines.join("\n");
        });
      });

    addViewCommand(group, "lint", "Enforce walk structure, limits, and metadata")
      .option("--phase <n>", "Filter to a specific phase number")
      .action((opts: { phase?: string }) => {
        const walksCfg = resolveWalksConfig(ctx.config, ctx.baseDir, ctx.cwd);
        let phaseFilter: number | undefined;
        if (opts.phase !== undefined) {
          phaseFilter = Number(opts.phase);
          if (!Number.isInteger(phaseFilter) || phaseFilter <= 0) {
            throw new SherpaError(
              `Invalid --phase "${opts.phase}". Expected a positive integer.`,
              ExitCode.USAGE,
              "INVALID_PHASE"
            );
          }
        }

        const parsed = parseWalksFromDirectory({
          dir: walksCfg.dir!,
          setupPath: walksCfg.setup,
          phaseFilter,
        });
        const lintResult: WalkLintResult = lintWalks(parsed, {
          maxProceduralWords: getMaxProceduralWords(ctx),
          maxStepsPerWalk: walksCfg.maxStepsPerWalk,
          maxActionsPerStep: walksCfg.maxActionsPerStep,
          maxWindowsPerAction: walksCfg.maxWindowsPerAction,
        });

        emitOutput(ctx, lintResult, (data) => {
          if (data.ok) {
            return `OK: ${data.walkCount} walk(s), ${data.stepCount} step(s) passed lint.`;
          }
          const lines = [
            `FAIL: ${data.errorCount} error(s), ${data.warningCount} warning(s) across ${data.walkCount} walk(s):`,
          ];
          for (const d of data.diagnostics) {
            const loc = d.walkId
              ? `${d.walkId}${d.stepNumber ? `.${d.stepNumber}` : ""}`
              : d.filePath ?? "setup";
            lines.push(`  [${d.severity.toUpperCase()}] (${d.rule}) ${loc}: ${d.message}`);
          }
          return lines.join("\n");
        });

        if (!lintResult.ok) {
          process.exitCode = ExitCode.ERROR;
        }
      });
  },
};

export const roundExtension: SherpaExtension = {
  subject: "round",
  summary: "Initialize and manage verification round logs",
  configKey: "walks",
  register(group: Command, ctx: SherpaContext): void {
    addAuthorCommand(
      group,
      "init",
      "Generate round Markdown log and record round start in store"
    )
      .requiredOption("--round <n>", "Round number (positive integer)")
      .option("--file <path>", "Output path for round Markdown log")
      .option("--header <path>", "Path to Markdown header file to prepend")
      .action((opts: { round: string; file?: string; header?: string }) => {
        const roundNum = Number(opts.round);
        if (!Number.isInteger(roundNum) || roundNum <= 0) {
          throw new SherpaError(
            `Invalid --round "${opts.round}". Expected a positive integer.`,
            ExitCode.USAGE,
            "INVALID_ROUND"
          );
        }
        const env = ctx.env ?? "local";
        const walksCfg = resolveWalksConfig(ctx.config, ctx.baseDir, ctx.cwd);
        const parsed = parseWalksFromDirectory({
          dir: walksCfg.dir!,
          setupPath: walksCfg.setup,
        });

        const roundsDir =
          walksCfg.roundsDir ?? path.resolve(walksCfg.dir!, "rounds");
        const project =
          typeof ctx.config.project === "string" ? ctx.config.project : undefined;

        const headerPath = opts.header
          ? path.resolve(ctx.cwd, opts.header)
          : walksCfg.roundHeader;
        let header: string | undefined;
        if (headerPath) {
          if (!fs.existsSync(headerPath)) {
            throw new SherpaError(
              `Header file not found: ${headerPath}`,
              ExitCode.NOT_FOUND,
              "HEADER_FILE_NOT_FOUND"
            );
          }
          header = fs.readFileSync(headerPath, "utf8");
        }

        const result = initRound({
          round: roundNum,
          env,
          project,
          baseDir: ctx.baseDir,
          roundsDir,
          filePath: opts.file ? path.resolve(ctx.cwd, opts.file) : undefined,
          header,
          parsed,
          dryRun: ctx.dryRun,
        });

        emitOutput(ctx, result, (data) => {
          if (data.dryRun) {
            return `[dry-run] Would write ${data.filePath}\n\n${data.content}`;
          }
          return `Initialized round ${data.round} (${data.env}) -> ${data.filePath} (${data.walkIds.length} walk(s), ${data.stepCount} step(s))`;
        });
      });

    addAuthorCommand(
      group,
      "record",
      "Parse a round Markdown log and record verdicts and findings in store"
    )
      .requiredOption("--round <n>", "Round number (positive integer)")
      .option("--file <path>", "Path to round Markdown log")
      .action((opts: { round: string; file?: string }) => {
        const roundNum = Number(opts.round);
        if (!Number.isInteger(roundNum) || roundNum <= 0) {
          throw new SherpaError(
            `Invalid --round "${opts.round}". Expected a positive integer.`,
            ExitCode.USAGE,
            "INVALID_ROUND"
          );
        }
        const walksCfg = resolveWalksConfig(ctx.config, ctx.baseDir, ctx.cwd);
        const roundsDir =
          walksCfg.roundsDir ?? path.resolve(walksCfg.dir!, "rounds");
        const filePath = opts.file
          ? path.resolve(ctx.cwd, opts.file)
          : path.resolve(roundsDir, `walk-round-${roundNum}.md`);

        const result = recordRoundFromLog({
          round: roundNum,
          env: ctx.env,
          baseDir: ctx.baseDir,
          filePath,
          dryRun: ctx.dryRun,
        });

        emitOutput(ctx, result, (data) => {
          const prefix = data.dryRun ? "[dry-run] Would record" : "Recorded";
          const openNote =
            data.openCount > 0
              ? `, ${data.openCount} open (${data.openSteps.join(", ")})`
              : "";
          return `${prefix} round ${data.round} from ${data.filePath}: ${data.passCount} PASS, ${data.failCount} FAIL, ${data.skipCount} SKIP, ${data.findings.length} finding(s)${openNote}.`;
        });
      });

    addReportCommand(
      group,
      "report",
      "Show per-round pass/fail/finding summary from .sherpa/"
    )
      .option("--round <n>", "Show detailed step verdicts for a single round")
      .option("--summary", "Omit per-step verdict lines when --round is specified")
      .action((opts: { round?: string; summary?: boolean }) => {
        let roundNum: number | undefined;
        if (opts.round !== undefined) {
          roundNum = Number(opts.round);
          if (!Number.isInteger(roundNum) || roundNum <= 0) {
            throw new SherpaError(
              `Invalid --round "${opts.round}". Expected a positive integer.`,
              ExitCode.USAGE,
              "INVALID_ROUND"
            );
          }
        }

        const result = getRoundReport({
          baseDir: ctx.baseDir,
          round: roundNum,
          summary: opts.summary,
        });

        emitOutput(ctx, result, (data) => {
          if (data.rounds.length === 0) {
            return "No rounds recorded in .sherpa/ yet.";
          }
          const lines: string[] = [];
          for (const r of data.rounds) {
            const status =
              r.totalSteps === 0
                ? "in-progress (no recorded verdicts)"
                : `${r.passCount}/${r.totalSteps} PASS, ${r.failCount} FAIL, ${r.skipCount} SKIP, ${r.findings.length} finding(s)`;
            lines.push(
              `Round ${r.round} (${r.env}) — ${status}${r.startedAt ? ` [started ${r.startedAt}]` : ""}`
            );
            for (const f of r.findings) {
              lines.push(`  [${f.id}] ${f.stepId}: ${f.summary}`);
            }
            if (r.verdicts) {
              for (const v of r.verdicts) {
                const tag = v.findingId ? ` (${v.findingId})` : "";
                lines.push(`  [${v.status}] ${v.stepId}${tag}`);
              }
            }
          }
          return lines.join("\n");
        });
      });
  },
};

export const gateExtension: SherpaExtension = {
  subject: "gate",
  summary: "Report gate automation coverage and multi-round stability",
  configKey: "walks",
  register(group: Command, ctx: SherpaContext): void {
    addReportCommand(
      group,
      "coverage",
      "Cross-check W<n>.<s> gates against @W<n>.<s> Playwright tags"
    )
      .option("--tests-dir <dir>", "Directory to scan for @W<n>.<s> test tags")
      .action((opts: { testsDir?: string }) => {
        const walksCfg = resolveWalksConfig(ctx.config, ctx.baseDir, ctx.cwd);
        const parsed = parseWalksFromDirectory({
          dir: walksCfg.dir!,
          setupPath: walksCfg.setup,
        });

        const testsDir = opts.testsDir
          ? path.resolve(ctx.cwd, opts.testsDir)
          : walksCfg.testsDir ?? path.resolve(ctx.baseDir, "tests");

        const coverage = computeGateCoverage({ parsed, testsDir });

        emitOutput(ctx, coverage, (data) => {
          const lines = [
            `Gate Coverage: ${data.coveredCount}/${data.total} (${data.coveragePercent}%)`,
          ];
          for (const g of data.gates) {
            const mark = g.covered ? "COVERED" : "UNCOVERED";
            lines.push(`  [${mark}] ${g.gateId} — ${g.title}`);
          }
          return lines.join("\n");
        });
      });

    addReportCommand(
      group,
      "stable",
      "List gates eligible for deterministic automation (2+ consecutive clean rounds)"
    )
      .option("--min-rounds <n>", "Minimum consecutive passing rounds", "2")
      .action((opts: { minRounds: string }) => {
        const minRounds = Number(opts.minRounds);
        if (!Number.isInteger(minRounds) || minRounds <= 0) {
          throw new SherpaError(
            `Invalid --min-rounds "${opts.minRounds}". Expected a positive integer.`,
            ExitCode.USAGE,
            "INVALID_MIN_ROUNDS"
          );
        }

        const result = queryStableGates({
          baseDir: ctx.baseDir,
          minRounds,
        });

        emitOutput(ctx, result, (data) => {
          if (data.stableGates.length === 0) {
            return `No gates with ${data.minRounds}+ consecutive passing rounds.`;
          }
          const lines = [
            `Stable Gates (${data.minRounds}+ consecutive passes):`,
          ];
          for (const g of data.stableGates) {
            lines.push(
              `  ${g.stepId}: ${g.consecutivePasses} pass(es) in rounds [${g.rounds.join(", ")}]`
            );
          }
          return lines.join("\n");
        });
      });
  },
};
