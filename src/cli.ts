import { createSherpaProgram, runSherpaCli } from "./cli-core/index.js";
import { builtinExtensions } from "./extensions/index.js";

const program = createSherpaProgram({
  extensions: builtinExtensions,
});

const exitCode = await runSherpaCli(program, process.argv);
if (exitCode !== 0) {
  process.exitCode = exitCode;
}
