import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { PassThrough } from "node:stream";
import { afterEach, describe, expect, it } from "vitest";
import {
  addAuthorCommand,
  addLifecycleCommand,
  addReportCommand,
  addViewCommand,
  CommandHeading,
  createLogger,
  createSherpaProgram,
  emitOutput,
  ExitCode,
  runSherpaCli,
  SherpaError,
  type SherpaExtension,
} from "../../src/cli-core/index.js";

const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sherpa-cli-core-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe("cli-core", () => {
  it("registers extension commands under View, Author, Report, and Lifecycle headings", () => {
    const ext: SherpaExtension = {
      subject: "demo",
      summary: "Demo subject",
      register(group) {
        addViewCommand(group, "list", "List items");
        addAuthorCommand(group, "create", "Create item");
        addReportCommand(group, "summary", "Show summary");
        addLifecycleCommand(group, "close", "Close item");
      },
    };

    const program = createSherpaProgram({ extensions: [ext] });
    const demoCmd = program.commands.find((c) => c.name() === "demo");
    expect(demoCmd).toBeDefined();

    const help = demoCmd!.helpInformation();
    expect(help).toContain(CommandHeading.VIEW);
    expect(help).toContain(CommandHeading.AUTHOR);
    expect(help).toContain(CommandHeading.REPORT);
    expect(help).toContain(CommandHeading.LIFECYCLE);
  });

  it("parses standard flags and emits valid JSON via --format json and --output", async () => {
    const dir = makeTempDir();
    const configPath = path.join(dir, "sherpa.config.json");
    const outFile = path.join(dir, "out.json");
    fs.writeFileSync(configPath, JSON.stringify({ project: "test-proj" }));

    let capturedPayload: unknown;
    const ext: SherpaExtension = {
      subject: "demo",
      summary: "Demo",
      register(group, ctx) {
        addViewCommand(group, "info", "Show info").action(() => {
          const payload = {
            project: ctx.config.project,
            env: ctx.env,
            dryRun: ctx.dryRun,
            yes: ctx.yes,
            verbose: ctx.verbose,
          };
          capturedPayload = payload;
          emitOutput(ctx, payload, (d) => `project=${d.project}`);
        });
      },
    };

    const program = createSherpaProgram({ extensions: [ext], cwd: dir });
    const code = await runSherpaCli(program, [
      "node",
      "sherpa",
      "--config",
      configPath,
      "--env",
      "staging",
      "--format",
      "json",
      "--output",
      outFile,
      "--dry-run",
      "--yes",
      "--verbose",
      "demo",
      "info",
    ]);

    expect(code).toBe(ExitCode.OK);
    expect(capturedPayload).toEqual({
      project: "test-proj",
      env: "staging",
      dryRun: true,
      yes: true,
      verbose: true,
    });

    const written = JSON.parse(fs.readFileSync(outFile, "utf8"));
    expect(written).toEqual(capturedPayload);
  });

  it("returns ExitCode.USAGE on invalid --format and ExitCode.NOT_FOUND on missing --config", async () => {
    const ext: SherpaExtension = {
      subject: "demo",
      summary: "Demo",
      register(group) {
        addViewCommand(group, "ping", "Ping").action(() => {});
      },
    };

    const prog1 = createSherpaProgram({ extensions: [ext] });
    const code1 = await runSherpaCli(prog1, [
      "node",
      "sherpa",
      "--format",
      "yaml",
      "demo",
      "ping",
    ]);
    expect(code1).toBe(ExitCode.USAGE);

    const prog2 = createSherpaProgram({ extensions: [ext] });
    const code2 = await runSherpaCli(prog2, [
      "node",
      "sherpa",
      "--config",
      "/nonexistent/sherpa.config.json",
      "demo",
      "ping",
    ]);
    expect(code2).toBe(ExitCode.NOT_FOUND);
  });

  it("logger respects verbose flag and writes to target stream", () => {
    const stream = new PassThrough();
    const chunks: string[] = [];
    stream.on("data", (c) => chunks.push(String(c)));

    const quiet = createLogger(false, stream);
    quiet.info("hidden");
    quiet.warn("visible-warn");
    expect(chunks.join("")).not.toContain("hidden");
    expect(chunks.join("")).toContain("[WARN] visible-warn");

    const loud = createLogger(true, stream);
    loud.debug("dbg", { a: 1 });
    expect(chunks.join("")).toContain('[DEBUG] dbg {"a":1}');
  });

  it("SherpaError carries exitCode and code", () => {
    const err = new SherpaError("bad input", ExitCode.USAGE, "BAD_INPUT");
    expect(err.exitCode).toBe(ExitCode.USAGE);
    expect(err.code).toBe("BAD_INPUT");
  });

  it("defaults CLI version to package.json version", () => {
    const pkg = JSON.parse(
      fs.readFileSync(path.resolve(process.cwd(), "package.json"), "utf8")
    ) as { version: string };
    const program = createSherpaProgram({ extensions: [] });
    expect(program.version()).toBe(pkg.version);
  });

  it("determineBumpLevel classifies patch, minor, and major commits", async () => {
    // @ts-expect-error -- untyped ESM helper script
    const mod = await import("../../scripts/bump-version.mjs");
    expect(mod.determineBumpLevel(["fix: handle empty config", "docs: update README"])).toBe("patch");
    expect(mod.determineBumpLevel(["fix: edge case", "feat(walk): add lint rule"])).toBe("minor");
    expect(mod.determineBumpLevel(["feat: new flag", "feat!: drop legacy format"])).toBe("major");
    expect(mod.determineBumpLevel(["chore: tweak\n\nBREAKING CHANGE: config schema"])).toBe("major");
  });
});
