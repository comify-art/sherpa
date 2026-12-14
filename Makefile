SHELL := bash
.SHELLFLAGS := -eu -o pipefail -c
.DEFAULT_GOAL := help

##@ Setup
install: ## Install dependencies
	npm ci

playwright-install: ## Install Playwright Chromium browser
	npx playwright install chromium

playwright-check: ## Verify Playwright Chromium browser is installed
	node -e 'import("./dist/runners/playwright/index.js").then(m => m.assertPlaywrightBrowserInstalled())'

##@ Development
dev: ## Watch tests during development
	npx vitest watch

##@ Quality
typecheck: ## Run TypeScript type check
	npm run type-check

test: ## Run unit tests
	npm test

##@ Build
build: ## Build TypeScript declarations and dist/sherpa.mjs
	npm run build

package: ## Verify npm package contents with dry-run
	npm run package

##@ Versioning
version-patch: ## Bump patch version in package.json without tagging
	npm run version:patch

version-minor: ## Bump minor version in package.json without tagging
	npm run version:minor

version-major: ## Bump major version in package.json without tagging
	npm run version:major

version-auto: ## Bump patch/minor/major from conventional commits since last v* tag
	npm run version:auto

##@ CI
ci: install typecheck test build ## Run full CI pipeline locally

##@ Cleanup
clean: ## Remove build artifacts
	rm -rf dist

help: ## Show this help
	@awk 'BEGIN {FS = ":.*##"; printf "\nUsage:\n  make \033[36m<target>\033[0m\n"} /^[a-zA-Z0-9_-]+:.*?##/ { printf "  \033[36m%-16s\033[0m %s\n", $$1, $$2 } /^##@/ { printf "\n\033[1m%s\033[0m\n", substr($$0, 5) } ' $(MAKEFILE_LIST)
