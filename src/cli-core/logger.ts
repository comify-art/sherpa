import type { SherpaLogger } from "./types.js";

export function createLogger(
  verbose = false,
  stream: NodeJS.WritableStream = process.stderr
): SherpaLogger {
  const write = (
    level: string,
    message: string,
    meta?: Record<string, unknown>
  ): void => {
    const suffix = meta && Object.keys(meta).length > 0 ? ` ${JSON.stringify(meta)}` : "";
    stream.write(`[${level}] ${message}${suffix}\n`);
  };

  return {
    info(message, meta) {
      if (verbose) {
        write("INFO", message, meta);
      }
    },
    warn(message, meta) {
      write("WARN", message, meta);
    },
    error(message, meta) {
      write("ERROR", message, meta);
    },
    debug(message, meta) {
      if (verbose) {
        write("DEBUG", message, meta);
      }
    },
  };
}
