import fs from "node:fs";
import {
  chromium,
  test as base,
  expect,
  type BrowserContext,
  type BrowserContextOptions,
  type Page,
} from "@playwright/test";
import { loadSherpaConfig } from "../../cli-core/config.js";
import {
  parseWalksFromDirectory,
  resolveWalksConfig,
} from "../../extensions/walk/core.js";
import type { PersonRole } from "../../extensions/walk/schema.js";

export interface SherpaPlaywrightOptions {
  sherpaConfigPath?: string;
  sherpaEnv: string;
}

export interface SherpaPlaywrightFixtures {
  personRoles: PersonRole[];
  personContexts: Map<string, BrowserContext>;
  personPages: Map<string, Page>;
  getPersonContext: (
    role: string,
    contextOptions?: BrowserContextOptions
  ) => Promise<BrowserContext>;
  getPersonPage: (
    role: string,
    contextOptions?: BrowserContextOptions
  ) => Promise<Page>;
}

export function loadPersonRoles(options: {
  configPath?: string;
  cwd?: string;
} = {}): PersonRole[] {
  const loaded = loadSherpaConfig({
    configPath: options.configPath,
    cwd: options.cwd,
  });
  const walksCfg = resolveWalksConfig(loaded.config, loaded.baseDir, options.cwd ?? process.cwd());
  if (!walksCfg.dir) {
    return [];
  }
  const parsed = parseWalksFromDirectory({
    dir: walksCfg.dir,
    setupPath: walksCfg.setup,
  });
  return parsed.people;
}

/**
 * Pre-flight check to fail fast before running Playwright tests when browser
 * binaries have not been downloaded yet.
 */
export function assertPlaywrightBrowserInstalled(
  executablePath: string = chromium.executablePath()
): void {
  if (!executablePath || !fs.existsSync(executablePath)) {
    throw new Error(
      `Playwright Chromium executable not found at "${executablePath}". Run "npx playwright install chromium" before running Playwright tests.`
    );
  }
}

export const test = base.extend<
  SherpaPlaywrightFixtures & SherpaPlaywrightOptions
>({
  sherpaConfigPath: [undefined, { option: true }],
  sherpaEnv: ["local", { option: true }],

  personRoles: async ({ sherpaConfigPath }, use) => {
    const roles = loadPersonRoles({ configPath: sherpaConfigPath });
    await use(roles);
  },

  personContexts: async ({ browser, personRoles, sherpaEnv }, use) => {
    const contexts = new Map<string, BrowserContext>();

    for (const person of personRoles) {
      const host = person.hosts[sherpaEnv.toLowerCase()];
      const baseURL =
        host && /^https?:\/\//i.test(host) ? host : undefined;
      const ctx = await browser.newContext(baseURL ? { baseURL } : undefined);
      contexts.set(person.role, ctx);
    }

    await use(contexts);

    for (const ctx of contexts.values()) {
      await ctx.close();
    }
  },

  personPages: async ({ personContexts }, use) => {
    const pages = new Map<string, Page>();
    for (const [role, ctx] of personContexts.entries()) {
      const page = await ctx.newPage();
      pages.set(role, page);
    }
    await use(pages);
  },

  getPersonContext: async ({ browser, personRoles, personContexts, sherpaEnv }, use) => {
    const createdExtra: BrowserContext[] = [];

    const getCtx = async (
      role: string,
      contextOptions?: BrowserContextOptions
    ): Promise<BrowserContext> => {
      const exact = personContexts.get(role);
      if (exact) return exact;

      const matched = [...personContexts.entries()].find(
        ([key]) => key.toLowerCase() === role.toLowerCase()
      );
      if (matched) return matched[1];

      const roleDef = personRoles.find(
        (p) => p.role.toLowerCase() === role.toLowerCase()
      );
      const host = roleDef?.hosts[sherpaEnv.toLowerCase()];
      const baseURL =
        contextOptions?.baseURL ??
        (host && /^https?:\/\//i.test(host) ? host : undefined);

      const ctx = await browser.newContext({
        ...contextOptions,
        ...(baseURL ? { baseURL } : {}),
      });
      personContexts.set(roleDef?.role ?? role, ctx);
      createdExtra.push(ctx);
      return ctx;
    };

    await use(getCtx);

    for (const ctx of createdExtra) {
      await ctx.close();
    }
  },

  getPersonPage: async ({ getPersonContext, personPages }, use) => {
    const getPage = async (
      role: string,
      contextOptions?: BrowserContextOptions
    ): Promise<Page> => {
      const existing = [...personPages.entries()].find(
        ([key]) => key.toLowerCase() === role.toLowerCase()
      );
      if (existing) return existing[1];

      const ctx = await getPersonContext(role, contextOptions);
      const page = ctx.pages()[0] ?? (await ctx.newPage());
      personPages.set(role, page);
      return page;
    };

    await use(getPage);
  },
});

export { expect };
export type { PersonRole };
