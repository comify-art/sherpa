export type PlaywrightRunnerModule = typeof import("./playwright/index.js");

/**
 * Lazy-load the Playwright runner only when a caller needs Playwright fixtures.
 * Keeps CLI startup and non-browser extensions free of @playwright/test imports.
 */
export async function loadPlaywrightRunner(): Promise<PlaywrightRunnerModule> {
  try {
    return await import("./playwright/index.js");
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    throw new Error(
      `Failed to load Playwright runner (ensure "@playwright/test" is installed): ${detail}`
    );
  }
}
