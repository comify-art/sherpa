import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { loadPlaywrightRunner } from "../../src/runners/index.js";
import {
  assertPlaywrightBrowserInstalled,
  expect as pwExpect,
  loadPersonRoles,
  test as pwTest,
} from "../../src/runners/playwright/index.js";

const REPO_ROOT = path.resolve(import.meta.dirname, "../..");

describe("Playwright multi-context fixture", () => {
  it("loads PersonRole[] from walk parse using sherpa.config.json", () => {
    const roles = loadPersonRoles({
      configPath: path.join(REPO_ROOT, "samples/v2-modern-portal/sherpa.config.json"),
    });
    expect(roles).toHaveLength(1);
    expect(roles[0].role).toBe("Admin");
    expect(roles[0].window).toBe("A");
    expect(roles[0].hosts.local).toContain("alex@example.com");
  });

  it("exports reusable Playwright test and expect", () => {
    expect(typeof pwTest).toBe("function");
    expect(typeof pwExpect).toBe("function");
  });

  it("lazy-loads Playwright runner via loadPlaywrightRunner and keeps CLI free of @playwright/test", async () => {
    const runner = await loadPlaywrightRunner();
    expect(runner.test).toBe(pwTest);
    expect(runner.expect).toBe(pwExpect);

    const cliBundle = path.join(REPO_ROOT, "dist/sherpa.mjs");
    if (fs.existsSync(cliBundle)) {
      const content = fs.readFileSync(cliBundle, "utf8");
      expect(content).not.toContain("@playwright/test");
    }
  });

  it("assertPlaywrightBrowserInstalled fails fast with install hint when executable is missing", () => {
    expect(() =>
      assertPlaywrightBrowserInstalled("/nonexistent/chrome-headless-shell")
    ).toThrow(/npx playwright install chromium/);
  });
});
