import type { SherpaExtension } from "../cli-core/index.js";
import { evalExtension } from "./eval/index.js";
import {
  gateExtension,
  roundExtension,
  walkExtension,
} from "./walk/index.js";

export * from "./eval/index.js";
export * from "./walk/index.js";

export const builtinExtensions: SherpaExtension[] = [
  walkExtension,
  roundExtension,
  gateExtension,
  evalExtension,
];
