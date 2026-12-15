import fs from "node:fs";
import path from "node:path";
import { marked, type Tokens } from "marked";
import { ExitCode, SherpaError } from "../../cli-core/types.js";
import type {
  LintDiagnostic,
  PersonRole,
  PhaseSummary,
  SetupTableRowIssue,
  Walk,
  WalkLintOptions,
  WalkLintResult,
  WalkParseResult,
  WalkStep,
  WalksConfig,
} from "./schema.js";

function resolveConfigPath(
  p: string,
  baseDir: string,
  cwd?: string
): string {
  const fromBase = path.resolve(baseDir, p);
  if (fs.existsSync(fromBase)) return fromBase;
  if (cwd) {
    const fromCwd = path.resolve(cwd, p);
    if (fs.existsSync(fromCwd)) return fromCwd;
  }
  return fromBase;
}

function readPositiveInt(val: unknown): number | undefined {
  return typeof val === "number" && Number.isInteger(val) && val > 0
    ? val
    : undefined;
}

export function resolveWalksConfig(
  config: Record<string, unknown>,
  baseDir: string,
  cwd?: string
): WalksConfig {
  const raw = config.walks;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {
      dir: path.resolve(baseDir, "walks"),
    };
  }
  const walksCfg = raw as Record<string, unknown>;
  const resolvedDir =
    typeof walksCfg.dir === "string"
      ? resolveConfigPath(walksCfg.dir, baseDir, cwd)
      : path.resolve(baseDir, "walks");
  const effectiveRoot =
    typeof walksCfg.dir === "string" &&
    cwd &&
    resolvedDir === path.resolve(cwd, walksCfg.dir)
      ? cwd
      : baseDir;

  return {
    dir: resolvedDir,
    setup:
      typeof walksCfg.setup === "string"
        ? resolveConfigPath(walksCfg.setup, effectiveRoot, cwd)
        : undefined,
    roundsDir:
      typeof walksCfg.roundsDir === "string"
        ? path.resolve(effectiveRoot, walksCfg.roundsDir)
        : undefined,
    testsDir:
      typeof walksCfg.testsDir === "string"
        ? resolveConfigPath(walksCfg.testsDir, effectiveRoot, cwd)
        : undefined,
    roundHeader:
      typeof walksCfg.roundHeader === "string"
        ? resolveConfigPath(walksCfg.roundHeader, effectiveRoot, cwd)
        : undefined,
    maxStepsPerWalk: readPositiveInt(walksCfg.maxStepsPerWalk),
    maxActionsPerStep: readPositiveInt(walksCfg.maxActionsPerStep),
    maxWindowsPerAction: readPositiveInt(walksCfg.maxWindowsPerAction),
    linkCommand:
      typeof walksCfg.linkCommand === "string"
        ? walksCfg.linkCommand
        : undefined,
    environments:
      walksCfg.environments &&
      typeof walksCfg.environments === "object" &&
      !Array.isArray(walksCfg.environments)
        ? (walksCfg.environments as Record<string, Record<string, string>>)
        : undefined,
  };
}

export function countWords(text: string): number {
  const cleaned = text
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).length;
}

export function extractAllWindowIds(text: string): string[] {
  const matches = new Set<string>();
  const regex = /\bwindow\s+([A-Za-z0-9_-]+)/gi;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    matches.add(match[1].toUpperCase());
  }
  return [...matches];
}

export function extractWindowId(personEntry: string): string | undefined {
  const match = /\bwindow\s+([A-Za-z0-9_-]+)/i.exec(personEntry);
  return match ? match[1].toUpperCase() : undefined;
}

export function extractPersonRoleName(personEntry: string): string {
  let cleaned = personEntry.trim().replace(/\.$/, "").trim();
  // Strip trailing parentheticals such as "(window A)" or "(`a@b.test`, window B)"
  while (/\([^)]*\)\s*$/.test(cleaned)) {
    cleaned = cleaned.replace(/\s*\([^)]*\)\s*$/, "").trim();
  }
  return cleaned.replace(/\s+in\s+phase\s+\d+$/i, "").trim();
}

function splitPersonsLine(raw: string): string[] {
  const items: string[] = [];
  let current = "";
  let depth = 0;
  for (const ch of raw) {
    if (ch === "(") {
      depth += 1;
      current += ch;
    } else if (ch === ")") {
      depth = Math.max(0, depth - 1);
      current += ch;
    } else if (depth === 0 && (ch === ";" || ch === "," || ch === "·")) {
      const trimmed = current.trim().replace(/\.$/, "").trim();
      if (trimmed) items.push(trimmed);
      current = "";
    } else {
      current += ch;
    }
  }
  const tail = current.trim().replace(/\.$/, "").trim();
  if (tail) items.push(tail);
  return items;
}

function validateMarkdownTableColumns(markdown: string): SetupTableRowIssue[] {
  const issues: SetupTableRowIssue[] = [];
  const rawLines = markdown.split(/\r?\n/);
  let expectedCols: number | null = null;
  for (let i = 0; i < rawLines.length; i++) {
    const trimmed = rawLines[i].trim();
    if (trimmed.startsWith("|")) {
      const cells = trimmed
        .replace(/^\|/, "")
        .replace(/\|$/, "")
        .split("|");
      if (expectedCols === null) {
        expectedCols = cells.length;
      } else if (cells.length !== expectedCols) {
        issues.push({
          line: i + 1,
          message: `Table row has ${cells.length} column(s), expected ${expectedCols}`,
        });
      }
    } else {
      expectedCols = null;
    }
  }
  return issues;
}

export function parseSetupMarkdown(
  markdown: string,
  _filePath?: string
): { people: PersonRole[]; issues: SetupTableRowIssue[] } {
  const issues: SetupTableRowIssue[] = [];
  const people: PersonRole[] = [];

  const tokens = marked.lexer(markdown);
  const tableTokens = tokens.filter(
    (t): t is Tokens.Table => t.type === "table"
  );

  if (tableTokens.length === 0) {
    // Also check raw lines for malformed pipe tables
    const lines = markdown.split(/\r?\n/);
    const tableLines = lines
      .map((line, idx) => ({ line: line.trim(), num: idx + 1 }))
      .filter((x) => x.line.startsWith("|"));
    if (tableLines.length > 0) {
      issues.push({
        line: tableLines[0].num,
        message: "Malformed People and Hosts markdown table",
      });
    } else {
      issues.push({
        line: 1,
        message: "Setup file is missing a People and Hosts markdown table",
      });
    }
    return { people, issues };
  }

  // Prefer the table that defines Role + Window; fall back to the first table
  const tableToken =
    tableTokens.find((t) => {
      const lower = t.header.map((h) => h.text.trim().toLowerCase());
      return lower.includes("role") && lower.includes("window");
    }) ?? tableTokens[0];

  const headers = tableToken.header.map((h) => h.text.trim());
  const lowerHeaders = headers.map((h) => h.toLowerCase());
  const roleIdx = lowerHeaders.indexOf("role");
  const windowIdx = lowerHeaders.indexOf("window");
  const linkSourceIdx = lowerHeaders.findIndex(
    (h) => h === "link source" || h === "linksource" || h === "link"
  );

  if (roleIdx === -1) {
    issues.push({ line: 1, message: 'Setup table is missing required "Role" column' });
  }
  if (windowIdx === -1) {
    issues.push({ line: 1, message: 'Setup table is missing required "Window" column' });
  }

  // Validate each contiguous Markdown table against its own header column count
  issues.push(...validateMarkdownTableColumns(markdown));

  if (roleIdx === -1 || windowIdx === -1) {
    return { people, issues };
  }

  for (let rIdx = 0; rIdx < tableToken.rows.length; rIdx++) {
    const row = tableToken.rows[rIdx];
    const role = (row[roleIdx]?.text ?? "").trim();
    const windowVal = (row[windowIdx]?.text ?? "").trim();
    const linkSource =
      linkSourceIdx >= 0 ? (row[linkSourceIdx]?.text ?? "").trim() : undefined;

    if (!role) {
      issues.push({
        line: rIdx + 1,
        message: "Setup table row has an empty Role value",
      });
      continue;
    }
    if (!windowVal) {
      issues.push({
        line: rIdx + 1,
        message: `Setup table row for "${role}" has an empty Window value`,
      });
    }

    const hosts: Record<string, string> = {};
    for (let c = 0; c < headers.length; c++) {
      if (c === roleIdx || c === windowIdx || c === linkSourceIdx) continue;
      const key = lowerHeaders[c];
      const val = (row[c]?.text ?? "").trim();
      if (key && val) {
        hosts[key] = val;
      }
    }

    people.push({
      role,
      hosts,
      window: windowVal,
      ...(linkSource ? { linkSource } : {}),
    });
  }

  return { people, issues };
}

export function parsePhaseMarkdown(
  markdown: string,
  filePath = "phase.md"
): { phase: PhaseSummary; walks: Walk[] } {
  const lines = markdown.split(/\r?\n/);
  let phaseNumber = 0;
  let phaseTitle = "";
  let declaredWalks: string[] = [];
  let phaseLeaves: string | undefined;

  const walks: Walk[] = [];
  let currentWalk: Walk | null = null;
  let currentStep: WalkStep | null = null;
  let inGate = false;

  const flushStep = () => {
    if (currentWalk && currentStep) {
      currentWalk.steps.push(currentStep);
      currentStep = null;
    }
  };

  const flushWalk = () => {
    flushStep();
    inGate = false;
    if (currentWalk) {
      walks.push(currentWalk);
      currentWalk = null;
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!currentWalk) {
      const h1Match = /^#\s+(.+)$/.exec(trimmed);
      if (h1Match && phaseNumber === 0) {
        const headingText = h1Match[1].trim();
        const phaseInHeading = /\bphase\s+(\d+)\b(?:\s*[—–:-]\s*(.+))?$/i.exec(headingText);
        if (phaseInHeading) {
          phaseNumber = Number(phaseInHeading[1]);
          const rawTitle = (phaseInHeading[2] ?? headingText).trim();
          phaseTitle = rawTitle.replace(/\s*[—–-]\s*`[^`]+`\s*$/, "").trim();
          continue;
        }
        const phaseInFilename = /(?:^|[-_])phase[-_]?(\d+)\b|-(\d+)-/i.exec(
          path.basename(filePath)
        );
        if (phaseInFilename) {
          phaseNumber = Number(phaseInFilename[1] ?? phaseInFilename[2]);
          phaseTitle = headingText.replace(/\s*[—–-]\s*`[^`]+`\s*$/, "").trim();
          continue;
        }
      }
      const walksMeta = /^\*\*Walks:\*\*\s*(.+)$/i.exec(trimmed);
      if (walksMeta) {
        const matches = walksMeta[1].match(/\bW\d+\b/g) ?? [];
        declaredWalks = [...new Set(matches)];
        continue;
      }
      const leavesMeta = /^\*\*Leaves:\*\*\s*(.+)$/i.exec(trimmed);
      if (leavesMeta) {
        phaseLeaves = leavesMeta[1].trim();
        continue;
      }
    }

    const walkHeading = /^##\s+(W\d+)\s*[—–-]\s*(.+)$/.exec(trimmed);
    if (walkHeading) {
      flushWalk();
      currentWalk = {
        id: walkHeading[1].trim(),
        title: walkHeading[2].trim(),
        phase: phaseNumber,
        filePath,
        persons: [],
        needs: "",
        leaves: "",
        steps: [],
      };
      continue;
    }

    if (!currentWalk) {
      continue;
    }

    // Any non-walk H1/H2 heading (e.g. "## Changes") or horizontal rule ends the current walk and its gate block
    if (/^#{1,2}\s+/.test(trimmed) || /^---+\s*$/.test(trimmed)) {
      flushWalk();
      continue;
    }

    const personsMatch = /^\*\*Persons:\*\*\s*(.+)$/i.exec(trimmed);
    if (personsMatch) {
      inGate = false;
      currentWalk.persons = splitPersonsLine(personsMatch[1]);
      continue;
    }

    const needsMatch = /^\*\*Needs:\*\*\s*(.+)$/i.exec(trimmed);
    if (needsMatch) {
      currentWalk.needs = needsMatch[1].trim();
      continue;
    }

    const leavesMatch = /^\*\*Leaves:\*\*\s*(.+)$/i.exec(trimmed);
    if (leavesMatch) {
      currentWalk.leaves = leavesMatch[1].trim();
      continue;
    }

    const designMatch = /^\*\*Design:\*\*\s*(.+)$/i.exec(trimmed);
    if (designMatch) {
      currentWalk.designLink = designMatch[1].trim();
      continue;
    }

    const gateMatch = /^\*\*Gate:\*\*(?:\s*(.+))?$/i.exec(trimmed);
    if (gateMatch) {
      flushStep();
      inGate = true;
      currentWalk.gate = gateMatch[1]?.trim() ?? "";
      continue;
    }

    if (inGate) {
      if (trimmed.startsWith("#")) {
        inGate = false;
      } else if (trimmed.length > 0) {
        currentWalk.gate = currentWalk.gate
          ? `${currentWalk.gate}\n${trimmed}`
          : trimmed;
        continue;
      } else {
        continue;
      }
    }

    // Top-level step: e.g. `1. **Invite.**`
    const stepMatch = /^(\d+)\.\s+\*\*(.+?)\*\*\s*(.*)$/.exec(line);
    if (stepMatch) {
      flushStep();
      const stepNumber = Number(stepMatch[1]);
      const title = stepMatch[2].replace(/\.$/, "").trim();
      currentStep = {
        walkId: currentWalk.id,
        stepNumber,
        title,
        actions: [],
        expect: [],
      };
      continue;
    }

    if (currentStep) {
      const expectMatch = /^\s*\*\*Expect:\*\*\s*(.+)$/i.exec(line);
      if (expectMatch) {
        currentStep.expect.push(expectMatch[1].trim());
        continue;
      }

      const actionMatch = /^\s+(\d+)\.\s+(.+)$/.exec(line);
      if (actionMatch) {
        currentStep.actions.push(actionMatch[2].trim());
        continue;
      }
    }
  }

  flushWalk();

  const tableIssues = validateMarkdownTableColumns(markdown);

  return {
    phase: {
      phase: phaseNumber,
      title: phaseTitle,
      filePath,
      declaredWalks,
      ...(phaseLeaves ? { leaves: phaseLeaves } : {}),
      ...(tableIssues.length > 0 ? { tableIssues } : {}),
    },
    walks,
  };
}

export function parseWalksFromDirectory(options: {
  dir: string;
  setupPath?: string;
  phaseFilter?: number;
}): WalkParseResult {
  const dir = path.resolve(options.dir);
  if (!fs.existsSync(dir)) {
    throw new SherpaError(
      `Walks directory not found: ${dir}`,
      ExitCode.NOT_FOUND,
      "WALKS_DIR_NOT_FOUND"
    );
  }

  let people: PersonRole[] = [];
  let setupIssues: SetupTableRowIssue[] | undefined;

  const candidateSetup =
    options.setupPath && fs.existsSync(options.setupPath)
      ? options.setupPath
      : fs.existsSync(path.join(dir, "setup.md"))
        ? path.join(dir, "setup.md")
        : undefined;

  if (candidateSetup) {
    const setupRaw = fs.readFileSync(candidateSetup, "utf8");
    const parsedSetup = parseSetupMarkdown(setupRaw, candidateSetup);
    people = parsedSetup.people;
    if (parsedSetup.issues.length > 0) {
      setupIssues = parsedSetup.issues;
    }
  }

  const resolvedSetup = candidateSetup ? path.resolve(candidateSetup) : undefined;

  const entries = fs
    .readdirSync(dir, { withFileTypes: true })
    .filter(
      (e) =>
        e.isFile() &&
        e.name.endsWith(".md") &&
        e.name.toLowerCase() !== "setup.md" &&
        e.name.toLowerCase() !== "readme.md" &&
        (!resolvedSetup || path.resolve(dir, e.name) !== resolvedSetup)
    )
    .map((e) => path.join(dir, e.name))
    .sort();

  const walks: Walk[] = [];
  const phases: PhaseSummary[] = [];

  for (const filePath of entries) {
    const raw = fs.readFileSync(filePath, "utf8");
    const parsed = parsePhaseMarkdown(raw, filePath);
    if (
      options.phaseFilter !== undefined &&
      parsed.phase.phase !== options.phaseFilter
    ) {
      continue;
    }
    phases.push(parsed.phase);
    walks.push(...parsed.walks);
  }

  if (options.phaseFilter !== undefined && phases.length === 0) {
    throw new SherpaError(
      `No walk phase ${options.phaseFilter} found in ${dir}`,
      ExitCode.NOT_FOUND,
      "PHASE_NOT_FOUND"
    );
  }

  return {
    walks,
    people,
    phases,
    ...(setupIssues ? { setupIssues } : {}),
  };
}

function parseGateStepReferences(gate: string): number[] | null {
  // e.g. "steps 1 to 4", "steps 1-4", "steps 1 and 2", "step 1"
  const rangeMatch = /\bsteps?\s+(\d+)\s*(?:to|-|–)\s*(\d+)\b/i.exec(gate);
  if (rangeMatch) {
    const start = Number(rangeMatch[1]);
    const end = Number(rangeMatch[2]);
    if (end >= start) {
      const nums: number[] = [];
      for (let n = start; n <= end; n++) nums.push(n);
      return nums;
    }
  }

  const listMatch = /\bsteps?\s+([\d,\s]+(?:and\s+\d+)?)\b/i.exec(gate);
  if (listMatch) {
    const nums = listMatch[1]
      .split(/,|\band\b|\s+/)
      .map((s) => s.trim())
      .filter((s) => /^\d+$/.test(s))
      .map(Number);
    if (nums.length > 0) return nums;
  }

  return null;
}

export function lintWalks(
  parsed: WalkParseResult,
  options: WalkLintOptions = {}
): WalkLintResult {
  const maxProceduralWords = options.maxProceduralWords ?? 20;
  const maxStepsPerWalk = options.maxStepsPerWalk ?? 10;
  const maxConcurrentWindows = options.maxConcurrentWindows ?? 2;
  const maxActionsPerStep = options.maxActionsPerStep ?? 10;
  const maxWindowsPerAction = options.maxWindowsPerAction ?? 2;

  const diagnostics: LintDiagnostic[] = [];

  // 1. Setup table issues
  if (parsed.setupIssues) {
    for (const issue of parsed.setupIssues) {
      diagnostics.push({
        severity: "error",
        rule: "setup-table-integrity",
        message: issue.message,
        line: issue.line,
      });
    }
  }

  // 2. Phase declared walks vs actual walks & phase table column integrity
  for (const phase of parsed.phases) {
    if (phase.tableIssues) {
      for (const issue of phase.tableIssues) {
        diagnostics.push({
          severity: "error",
          rule: "table-column-count",
          message: issue.message,
          filePath: phase.filePath,
          line: issue.line,
        });
      }
    }
    if (phase.declaredWalks.length > 0) {
      const actualIds = new Set(
        parsed.walks
          .filter((w) => w.filePath === phase.filePath)
          .map((w) => w.id)
      );
      for (const declared of phase.declaredWalks) {
        if (!actualIds.has(declared)) {
          diagnostics.push({
            severity: "error",
            rule: "phase-walks-match",
            message: `Phase ${phase.phase} declares walk ${declared} in **Walks:**, but no "## ${declared}" section was found`,
            filePath: phase.filePath,
            walkId: declared,
          });
        }
      }
      for (const actual of actualIds) {
        if (!phase.declaredWalks.includes(actual)) {
          diagnostics.push({
            severity: "error",
            rule: "phase-walks-match",
            message: `Walk ${actual} is present in Phase ${phase.phase} but missing from **Walks:** header`,
            filePath: phase.filePath,
            walkId: actual,
          });
        }
      }
    }
  }

  // 3. Cross-phase uniqueness
  const seenWalkIds = new Map<string, string>();
  const knownRoles = new Set(parsed.people.map((p) => p.role.toLowerCase()));

  let totalSteps = 0;

  for (const walk of parsed.walks) {
    if (seenWalkIds.has(walk.id)) {
      diagnostics.push({
        severity: "error",
        rule: "unique-walk-id",
        message: `Duplicate walk ID "${walk.id}" (already defined in ${seenWalkIds.get(walk.id)})`,
        filePath: walk.filePath,
        walkId: walk.id,
      });
    } else {
      seenWalkIds.set(walk.id, walk.filePath ?? "unknown");
    }

    // Metadata checks
    if (walk.persons.length === 0) {
      diagnostics.push({
        severity: "error",
        rule: "required-metadata",
        message: `Walk ${walk.id} is missing **Persons:** metadata`,
        filePath: walk.filePath,
        walkId: walk.id,
      });
    }
    if (!walk.needs) {
      diagnostics.push({
        severity: "error",
        rule: "required-metadata",
        message: `Walk ${walk.id} is missing **Needs:** metadata`,
        filePath: walk.filePath,
        walkId: walk.id,
      });
    }
    if (!walk.leaves) {
      diagnostics.push({
        severity: "error",
        rule: "required-metadata",
        message: `Walk ${walk.id} is missing **Leaves:** metadata`,
        filePath: walk.filePath,
        walkId: walk.id,
      });
    }

    // Concurrent windows <= 2
    const windows = new Set<string>();
    for (const person of walk.persons) {
      const win = extractWindowId(person);
      if (win) windows.add(win);
      if (knownRoles.size > 0) {
        const roleName = extractPersonRoleName(person);
        if (!knownRoles.has(roleName.toLowerCase())) {
          diagnostics.push({
            severity: "error",
            rule: "person-role-defined",
            message: `Walk ${walk.id} references person "${roleName}" not found in setup table`,
            filePath: walk.filePath,
            walkId: walk.id,
          });
        }
      }
    }
    if (windows.size > maxConcurrentWindows) {
      diagnostics.push({
        severity: "error",
        rule: "max-concurrent-windows",
        message: `Walk ${walk.id} uses ${windows.size} concurrent windows (${[...windows].join(", ")}), max allowed is ${maxConcurrentWindows}`,
        filePath: walk.filePath,
        walkId: walk.id,
      });
    }

    // Step count limits
    if (walk.steps.length === 0) {
      diagnostics.push({
        severity: "error",
        rule: "steps-required",
        message: `Walk ${walk.id} has no steps`,
        filePath: walk.filePath,
        walkId: walk.id,
      });
    } else if (walk.steps.length > maxStepsPerWalk) {
      diagnostics.push({
        severity: "error",
        rule: "max-steps",
        message: `Walk ${walk.id} has ${walk.steps.length} steps, max allowed is ${maxStepsPerWalk}`,
        filePath: walk.filePath,
        walkId: walk.id,
      });
    }

    totalSteps += walk.steps.length;

    for (let idx = 0; idx < walk.steps.length; idx++) {
      const step = walk.steps[idx];
      const expectedNum = idx + 1;
      if (step.stepNumber !== expectedNum) {
        diagnostics.push({
          severity: "error",
          rule: "step-numbering",
          message: `Walk ${walk.id} step ${step.stepNumber} is out of sequence (expected ${expectedNum})`,
          filePath: walk.filePath,
          walkId: walk.id,
          stepNumber: step.stepNumber,
        });
      }

      if (step.actions.length === 0) {
        diagnostics.push({
          severity: "error",
          rule: "action-required",
          message: `Walk ${walk.id} step ${step.stepNumber} has no actions`,
          filePath: walk.filePath,
          walkId: walk.id,
          stepNumber: step.stepNumber,
        });
      } else if (step.actions.length > maxActionsPerStep) {
        diagnostics.push({
          severity: "error",
          rule: "max-actions",
          message: `Walk ${walk.id} step ${step.stepNumber} has ${step.actions.length} actions, max allowed is ${maxActionsPerStep}`,
          filePath: walk.filePath,
          walkId: walk.id,
          stepNumber: step.stepNumber,
        });
      }

      for (const action of step.actions) {
        const words = countWords(action);
        if (words > maxProceduralWords) {
          diagnostics.push({
            severity: "error",
            rule: "action-word-limit",
            message: `Walk ${walk.id} step ${step.stepNumber} action has ${words} words (max ${maxProceduralWords}): "${action}"`,
            filePath: walk.filePath,
            walkId: walk.id,
            stepNumber: step.stepNumber,
          });
        }
        const actionWindows = extractAllWindowIds(action);
        if (actionWindows.length > maxWindowsPerAction) {
          diagnostics.push({
            severity: "error",
            rule: "max-action-windows",
            message: `Walk ${walk.id} step ${step.stepNumber} action references ${actionWindows.length} windows (${actionWindows.join(", ")}), max allowed is ${maxWindowsPerAction}`,
            filePath: walk.filePath,
            walkId: walk.id,
            stepNumber: step.stepNumber,
          });
        }
      }

      if (step.expect.length === 0) {
        diagnostics.push({
          severity: "error",
          rule: "expect-required",
          message: `Walk ${walk.id} step ${step.stepNumber} is missing **Expect:** assertion`,
          filePath: walk.filePath,
          walkId: walk.id,
          stepNumber: step.stepNumber,
        });
      }
    }

    // Gate check
    if (!walk.gate) {
      diagnostics.push({
        severity: "error",
        rule: "gate-required",
        message: `Walk ${walk.id} is missing **Gate:** line`,
        filePath: walk.filePath,
        walkId: walk.id,
      });
    } else if (walk.steps.length > 0) {
      const referenced = parseGateStepReferences(walk.gate);
      if (referenced) {
        const actualNums = walk.steps.map((s) => s.stepNumber);
        const missingFromGate = actualNums.filter((n) => !referenced.includes(n));
        const extraInGate = referenced.filter((n) => !actualNums.includes(n));
        if (missingFromGate.length > 0 || extraInGate.length > 0) {
          diagnostics.push({
            severity: "error",
            rule: "gate-match",
            message: `Walk ${walk.id} **Gate:** references steps [${referenced.join(", ")}], but walk has steps [${actualNums.join(", ")}]`,
            filePath: walk.filePath,
            walkId: walk.id,
          });
        }
      }
    }
  }

  const errorCount = diagnostics.filter((d) => d.severity === "error").length;
  const warningCount = diagnostics.filter((d) => d.severity === "warning").length;

  return {
    ok: errorCount === 0,
    errorCount,
    warningCount,
    walkCount: parsed.walks.length,
    stepCount: totalSteps,
    diagnostics,
  };
}
