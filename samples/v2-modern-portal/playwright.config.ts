import path from "node:path";
import { defineConfig } from "@playwright/test";

const SAMPLE_DIR = import.meta.dirname;

export default defineConfig({
  testDir: path.join(SAMPLE_DIR, "tests"),
  globalSetup: path.join(SAMPLE_DIR, "playwright.global-setup.ts"),
  fullyParallel: false,
  workers: 1,
  retries: 0,
  use: {
    baseURL: "http://localhost:5473",
    trace: "on-first-retry",
    sherpaConfigPath: path.join(SAMPLE_DIR, "sherpa.config.json"),
    sherpaEnv: "local",
  } as Record<string, unknown>,
});
