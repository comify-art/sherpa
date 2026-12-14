# Sherpa — Dev & Publishing Setup (`publishing-and-dev-setup.md`)

Guide for local development, `package.json` packaging requirements, GitHub branch setup, and publishing `sherpa` (CLI + reusable `@sherpa/cli-core` exports) to npmjs.org using Trusted Publishing (OIDC).

---

## 1. Local Dev Setup

- **Node.js:** v22+ (matches `.github/workflows/ci.yml` and `publish.yml`).
- **Standard commands** (once `S1` initializes `package.json`):

```bash
npm ci
npm run type-check
npm test
npm run build        # bundles dist/sherpa.mjs (single-file CLI) + library types
node dist/sherpa.mjs --help
```

To test `sherpa` globally in sibling repos during local development:

```bash
npm link             # exposes `sherpa` on PATH
```

---

## 2. `package.json` Requirements for CLI + Library + Provenance

Before publishing, ensure `package.json` includes:

1. **Name & license:** `"name": "@comify.art/sherpa"` (or unscoped `"sherpa"` if available), `"license": "Apache-2.0"`.
2. **CLI binary:** `"bin": { "sherpa": "./dist/sherpa.mjs" }` (with `#!/usr/bin/env node` at the top of the built entrypoint).
3. **Library exports:** `"exports"` exposing `"./cli-core"`, `"./store"`, `"./extensions"`, and `"./runners/playwright"` so external CLIs and `testing/` suites can import types and helpers cleanly.
4. **Published files:** `"files": ["dist", "skills", "README.md", "LICENSE"]`.
5. **Repository metadata (required for `--provenance`):**
   ```json
   "repository": {
     "type": "git",
     "url": "git+https://github.com/comify-art/sherpa.git"
   }
   ```
   `npm publish --provenance` fails if `repository.url` does not match the GitHub repository running `publish.yml`.

---

## 3. GitHub Repository Setup (`comify-art/sherpa`)

1. **Push initial branches:**
   ```bash
   git push -u origin main
   git push -u origin murali-dev
   ```
2. **Branch protection / ruleset on `main`:**
   - Require a pull request before merging.
   - Require status checks to pass: `Type-Check, Test & Build` (`.github/workflows/ci.yml`) and `Require Owner Approval` (`.github/workflows/main-approval-guard.yml`).

---

## 4. Publishing to npmjs.org (Trusted Publishing / OIDC)

`.github/workflows/publish.yml` uses `id-token: write` and `npm publish --access public --provenance`—**no long-lived `NPM_TOKEN` secret is needed** once Trusted Publishing is configured.

1. **First-time publish (bootstrap the package on npmjs.org):**
   Trusted Publisher settings live on an existing package's settings page on npmjs.com. For the initial `1.0.0` publish of a brand-new package:
   ```bash
   npm login
   npm run build
   npm publish --access public
   ```
2. **Configure Trusted Publisher on npmjs.com:**
   - Open the package on npmjs.com → **Settings** → **Trusted Publisher** → **GitHub Actions**.
   - **Organization or user:** `comify-art`
   - **Repository:** `sherpa`
   - **Workflow filename:** `publish.yml`
   - **Environment name:** *(leave blank)*
3. **Subsequent releases (SemVer bumps):**
   - Bump `package.json` and `package-lock.json` on `murali-dev` without creating a local tag:
     - `npm run version:patch` (or `make version-patch`) for backwards-compatible fixes (`1.0.x`).
     - `npm run version:minor` (or `make version-minor`) for backwards-compatible new features (`1.x.0`).
     - `npm run version:major` (or `make version-major`) for breaking changes (`x.0.0`).
     - `npm run version:auto` (or `make version-auto`) to pick `patch`, `minor`, or `major` automatically from conventional commits since the last `v*` tag (`--dry-run` previews).
   - Merge PR to `main`, and create a **GitHub Release** (`published`, e.g. `v1.0.1`)—or trigger `Publish to npmjs.org` via `workflow_dispatch`.
   - Verify the package and its **Provenance** badge on npmjs.com.
