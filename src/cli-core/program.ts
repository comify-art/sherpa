import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Command } from "commander";
import { loadSherpaConfig } from "./config.js";
import { createLogger } from "./logger.js";
import {
  ExitCode,
  SherpaError,
  type OutputFormat,
  type SherpaContext,
  type SherpaExtension,
} from "./types.js";

function readPackageVersion(): string {
  let dir = dirname(fileURLToPath(import.meta.url));
  for (let i = 0; i < 6; i += 1) {
    const candidate = join(dir, "package.json");
    if (existsSync(candidate)) {
      try {
        const parsed = JSON.parse(readFileSync(candidate, "utf8")) as { version?: string };
        if (parsed.version) {
          return parsed.version;
        }
      } catch {
        // Ignore unreadable package.json and continue walking up.
      }
    }
    const parent = dirname(dir);
    if (parent === dir) {
      break;
    }
    dir = parent;
  }
  return "1.0.0";
}

export interface CreateProgramOptions {
  name?: string;
  version?: string;
  description?: string;
  extensions: SherpaExtension[];
  cwd?: string;
}

export function createInitialContext(cwd = process.cwd()): SherpaContext {
  return {
    config: {},
    baseDir: cwd,
    cwd,
    format: "text",
    dryRun: false,
    yes: false,
    verbose: false,
    logger: createLogger(false),
  };
}

export function resolveContextFromCommand(
  rootCommand: Command,
  ctx: SherpaContext,
  cwd = process.cwd()
): SherpaContext {
  const opts = rootCommand.opts<{
    config?: string;
    env?: string;
    format?: string;
    output?: string;
    dryRun?: boolean;
    yes?: boolean;
    verbose?: boolean;
    limit?: string;
    cursor?: string;
  }>();

  const rawFormat = opts.format ?? "text";
  if (rawFormat !== "text" && rawFormat !== "json") {
    throw new SherpaError(
      `Invalid --format "${rawFormat}". Expected "text" or "json".`,
      ExitCode.USAGE,
      "INVALID_FORMAT"
    );
  }
  const format: OutputFormat = rawFormat;

  let limit: number | undefined;
  if (opts.limit !== undefined) {
    const parsedLimit = Number(opts.limit);
    if (!Number.isInteger(parsedLimit) || parsedLimit <= 0) {
      throw new SherpaError(
        `Invalid --limit "${opts.limit}". Expected a positive integer.`,
        ExitCode.USAGE,
        "INVALID_LIMIT"
      );
    }
    limit = parsedLimit;
  }

  const verbose = Boolean(opts.verbose);
  const loaded = loadSherpaConfig({
    configPath: opts.config,
    cwd,
  });

  ctx.config = loaded.config;
  ctx.configPath = loaded.configPath;
  ctx.baseDir = loaded.baseDir;
  ctx.cwd = cwd;
  ctx.env = opts.env;
  ctx.format = format;
  ctx.output = opts.output;
  ctx.dryRun = Boolean(opts.dryRun);
  ctx.yes = Boolean(opts.yes);
  ctx.verbose = verbose;
  ctx.limit = limit;
  ctx.cursor = opts.cursor;
  ctx.logger = createLogger(verbose);

  return ctx;
}

export function createSherpaProgram(options: CreateProgramOptions): Command {
  const cwd = options.cwd ?? process.cwd();
  const program = new Command();

  program
    .name(options.name ?? "sherpa")
    .description(
      options.description ??
        "Project-agnostic CLI framework, history store, and runner platform for structured procedures"
    )
    .version(options.version ?? readPackageVersion());

  program
    .option("--config <path>", "Path to sherpa.config.json")
    .option("--env <name>", "Target environment name (e.g. local, staging)")
    .option("--format <text|json>", "Output format (text or json)", "text")
    .option("--output <file>", "Write command output to file")
    .option("--dry-run", "Preview mutations without writing files or store", false)
    .option("--yes", "Assume yes for confirmation prompts", false)
    .option("--verbose", "Enable verbose diagnostic logging", false)
    .option("--limit <n>", "Maximum number of items to return")
    .option("--cursor <token>", "Pagination cursor token");

  const ctx = createInitialContext(cwd);

  program.hook("preAction", () => {
    resolveContextFromCommand(program, ctx, cwd);
  });

  for (const ext of options.extensions) {
    const group = program.command(ext.subject).description(ext.summary);
    ext.register(group, ctx);
  }

  return program;
}

export async function runSherpaCli(
  program: Command,
  argv: string[] = process.argv
): Promise<number> {
  try {
    await program.parseAsync(argv);
    return ExitCode.OK;
  } catch (err) {
    if (err instanceof SherpaError) {
      process.stderr.write(`Error [${err.code}]: ${err.message}\n`);
      return err.exitCode;
    }
    const message = err instanceof Error ? err.message : String(err);
    process.stderr.write(`Error: ${message}\n`);
    return ExitCode.ERROR;
  }
}
