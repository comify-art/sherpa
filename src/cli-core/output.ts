import fs from "node:fs";
import path from "node:path";
import type { SherpaContext } from "./types.js";

export function formatOutput<T>(
  ctx: Pick<SherpaContext, "format">,
  payload: T,
  formatText: (data: T) => string
): string {
  if (ctx.format === "json") {
    return JSON.stringify(payload, null, 2) + "\n";
  }
  const text = formatText(payload);
  return text.endsWith("\n") ? text : text + "\n";
}

export function emitOutput<T>(
  ctx: Pick<SherpaContext, "format" | "output" | "logger">,
  payload: T,
  formatText: (data: T) => string,
  stdout: NodeJS.WritableStream = process.stdout
): string {
  const rendered = formatOutput(ctx, payload, formatText);
  if (ctx.output) {
    const resolved = path.resolve(ctx.output);
    fs.mkdirSync(path.dirname(resolved), { recursive: true });
    fs.writeFileSync(resolved, rendered, "utf8");
    ctx.logger.info(`Wrote output to ${resolved}`);
  } else {
    stdout.write(rendered);
  }
  return rendered;
}
