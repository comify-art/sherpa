import type { Command } from "commander";

export const ExitCode = {
  OK: 0,
  ERROR: 1,
  USAGE: 2,
  NOT_FOUND: 3,
} as const;

export type ExitCodeValue = (typeof ExitCode)[keyof typeof ExitCode];

export type OutputFormat = "text" | "json";

export const CommandHeading = {
  VIEW: "View — read-only:",
  AUTHOR: "Author — create and edit:",
  REPORT: "Report — aggregates and coverage:",
  LIFECYCLE: "Lifecycle — state transitions:",
} as const;

export type CommandHeadingValue =
  (typeof CommandHeading)[keyof typeof CommandHeading];

export const COMMAND_HEADINGS_ORDER: readonly CommandHeadingValue[] = [
  CommandHeading.VIEW,
  CommandHeading.AUTHOR,
  CommandHeading.REPORT,
  CommandHeading.LIFECYCLE,
];

export interface SherpaLogger {
  info(message: string, meta?: Record<string, unknown>): void;
  warn(message: string, meta?: Record<string, unknown>): void;
  error(message: string, meta?: Record<string, unknown>): void;
  debug(message: string, meta?: Record<string, unknown>): void;
}

export interface SherpaContext {
  config: Record<string, unknown>;
  configPath?: string;
  baseDir: string;
  cwd: string;
  env?: string;
  format: OutputFormat;
  output?: string;
  dryRun: boolean;
  yes: boolean;
  verbose: boolean;
  limit?: number;
  cursor?: string;
  logger: SherpaLogger;
}

export interface SherpaExtension {
  subject: string;
  summary: string;
  configKey?: string;
  register(group: Command, ctx: SherpaContext): void;
}

export class SherpaError extends Error {
  readonly exitCode: ExitCodeValue;
  readonly code: string;

  constructor(
    message: string,
    exitCode: ExitCodeValue = ExitCode.ERROR,
    code = "SHERPA_ERROR"
  ) {
    super(message);
    this.name = "SherpaError";
    this.exitCode = exitCode;
    this.code = code;
  }
}
