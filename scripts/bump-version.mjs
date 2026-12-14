#!/usr/bin/env node
/**
 * Determine and apply the next SemVer bump (patch, minor, or major) from git commits
 * since the last v* tag, or apply an explicit --level override.
 *
 * Rules:
 * - BREAKING CHANGE or `<type>!:` -> major
 * - `feat:` / `feat(...):` -> minor
 * - Any other change (`fix:`, `docs:`, `chore:`, `refactor:`, `test:`, etc.) -> patch
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const LEVEL_RANK = { patch: 1, minor: 2, major: 3 };

/**
 * Classify a single commit message into patch, minor, or major.
 */
export function classifyCommitMessage(message) {
  const normalized = message.trim();
  if (!normalized) {
    return "patch";
  }
  const firstLine = normalized.split(/\r?\n/, 1)[0] ?? "";
  if (/^[a-z]+(?:\([^)]+\))?!:/.test(firstLine) || /\bBREAKING CHANGE:/m.test(normalized)) {
    return "major";
  }
  if (/^feat(?:\([^)]+\))?:/.test(firstLine)) {
    return "minor";
  }
  return "patch";
}

/**
 * Determine the highest SemVer bump level across an array of commit messages.
 */
export function determineBumpLevel(messages) {
  let highest = "patch";
  for (const msg of messages) {
    const level = classifyCommitMessage(msg);
    if (LEVEL_RANK[level] > LEVEL_RANK[highest]) {
      highest = level;
    }
  }
  return highest;
}

function runGit(args, cwd) {
  return execFileSync("git", args, {
    cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  }).trim();
}

function getCommitMessages(cwd, baseRef) {
  let ref = baseRef;
  if (!ref) {
    try {
      ref = runGit(["describe", "--tags", "--abbrev=0", "--match", "v*"], cwd);
    } catch {
      ref = "";
    }
  }
  const range = ref ? `${ref}..HEAD` : "HEAD";
  try {
    const raw = runGit(["log", range, "--format=%B%x1e"], cwd);
    return raw
      .split("\x1e")
      .map((entry) => entry.trim())
      .filter(Boolean);
  } catch {
    return [];
  }
}

function parseCliArgs(argv) {
  const opts = { dryRun: false, level: undefined, base: undefined };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--dry-run") {
      opts.dryRun = true;
    } else if (arg === "--level") {
      opts.level = argv[i + 1];
      i += 1;
    } else if (arg === "--base") {
      opts.base = argv[i + 1];
      i += 1;
    }
  }
  return opts;
}

function main() {
  const repoRoot = dirname(dirname(fileURLToPath(import.meta.url)));
  const opts = parseCliArgs(process.argv.slice(2));
  const pkgPath = join(repoRoot, "package.json");
  const currentVersion = JSON.parse(readFileSync(pkgPath, "utf8")).version;

  let level = opts.level;
  if (!level) {
    const messages = getCommitMessages(repoRoot, opts.base);
    level = determineBumpLevel(messages);
  }
  if (!(level in LEVEL_RANK)) {
    console.error(`Invalid bump level "${level}". Expected patch, minor, or major.`);
    process.exit(1);
  }

  if (opts.dryRun) {
    console.log(`[dry-run] Current: ${currentVersion} -> next bump: ${level}`);
    return;
  }

  const nextVersion = execFileSync(
    "npm",
    ["version", level, "--no-git-tag-version"],
    { cwd: repoRoot, encoding: "utf8" }
  ).trim();
  console.log(`Bumped ${currentVersion} -> ${nextVersion} (${level})`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
