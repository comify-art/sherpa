import fs from "node:fs";
import path from "node:path";
import { ExitCode, SherpaError } from "./types.js";

export interface LoadedConfig {
  config: Record<string, unknown>;
  configPath?: string;
  baseDir: string;
}

export function loadSherpaConfig(options: {
  configPath?: string;
  cwd?: string;
} = {}): LoadedConfig {
  const cwd = path.resolve(options.cwd ?? process.cwd());

  if (options.configPath) {
    const resolved = path.resolve(cwd, options.configPath);
    if (!fs.existsSync(resolved)) {
      throw new SherpaError(
        `Config file not found: ${resolved}`,
        ExitCode.NOT_FOUND,
        "CONFIG_NOT_FOUND"
      );
    }
    return {
      config: readJsonConfig(resolved),
      configPath: resolved,
      baseDir: path.dirname(resolved),
    };
  }

  const defaultPath = path.join(cwd, "sherpa.config.json");
  if (fs.existsSync(defaultPath)) {
    return {
      config: readJsonConfig(defaultPath),
      configPath: defaultPath,
      baseDir: cwd,
    };
  }

  return {
    config: {},
    baseDir: cwd,
  };
}

function readJsonConfig(filePath: string): Record<string, unknown> {
  let raw: string;
  try {
    raw = fs.readFileSync(filePath, "utf8");
  } catch (err) {
    throw new SherpaError(
      `Failed to read config file ${filePath}: ${err instanceof Error ? err.message : String(err)}`,
      ExitCode.ERROR,
      "CONFIG_READ_ERROR"
    );
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    throw new SherpaError(
      `Invalid JSON in config file ${filePath}: ${err instanceof Error ? err.message : String(err)}`,
      ExitCode.USAGE,
      "CONFIG_INVALID_JSON"
    );
  }

  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new SherpaError(
      `Config file ${filePath} must contain a JSON object`,
      ExitCode.USAGE,
      "CONFIG_INVALID_SHAPE"
    );
  }

  return parsed as Record<string, unknown>;
}
