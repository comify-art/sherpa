import { assertPlaywrightBrowserInstalled } from "../../src/runners/playwright/index.js";

export default function globalSetup(): void {
  assertPlaywrightBrowserInstalled();
}
