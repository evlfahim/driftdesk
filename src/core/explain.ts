import type { DriftEntry, DriftExplanation, Severity } from './types.js';

interface ExplainContext {
  severity?: Severity;
}

const ENV_WHY: Record<string, string> = {
  PATH: 'PATH controls which executables are found first; different PATH means different tools run.',
  NODE_ENV: 'NODE_ENV changes runtime behavior (dev vs production) for Node apps.',
  CI: 'CI marks the environment as continuous integration; tools behave differently under CI.',
  SHELL: 'SHELL determines the default shell and which rc files load.',
  HOME: 'HOME changes where dotfiles, caches and configs are read from.',
  EDITOR: 'EDITOR is the default editor for git/vim/etc.; mismatch causes inconsistent edits.',
  LANG: 'LANG/LC_ALL control locale-sensitive output and sorting.',
  LC_ALL: 'LC_ALL overrides LANG and controls locale-sensitive output and sorting.',
  TZ: 'TZ controls timezone; timestamps and scheduled jobs differ across machines.',
  DATABASE_URL: 'DATABASE_URL points at the database; a wrong URL means wrong data or connection failure.',
  REDIS_URL: 'REDIS_URL points at the cache/queue; a wrong URL means stale or missing cache.',
};

const TOOL_WHY: Record<string, string> = {
  node: 'Node version changes runtime behavior and native module compatibility.',
  npm: 'npm version changes install behavior and lockfile handling.',
  pnpm: 'pnpm version changes install behavior and lockfile handling.',
  yarn: 'Yarn version changes install behavior and lockfile handling.',
  git: 'Git version changes behavior of merges, hooks and worktrees.',
  docker: 'Docker version changes image builds, compose behavior and networking.',
  kubectl: 'kubectl version changes cluster API behavior and output format.',
};

function describeValue(entry: DriftEntry): string {
  if (entry.secret) return '(secret)';
  if (entry.kind === 'removed') return `was "${entry.valueA}"`;
  if (entry.kind === 'added') return `is now "${entry.valueB}"`;
  return `changed from "${entry.valueA}" to "${entry.valueB}"`;
}

function whyFor(entry: DriftEntry): string {
  if (entry.category === 'env') {
    const known = ENV_WHY[entry.key];
    if (known) return `${known} ${describeValue(entry)}.`;
    return `Environment variable ${entry.key} differs; ${describeValue(entry)}.`;
  }
  if (entry.category === 'tool') {
    const known = TOOL_WHY[entry.key];
    if (known) return `${known} ${describeValue(entry)}.`;
    return `Installed tool ${entry.key} differs; ${describeValue(entry)}.`;
  }
  if (entry.category === 'flag') {
    return `Machine flag ${entry.key} differs; ${describeValue(entry)}.`;
  }
  return `Shell alias ${entry.key} differs; ${describeValue(entry)}.`;
}

function impactFor(entry: DriftEntry): string {
  if (entry.category === 'env') {
    if (entry.secret) return 'Secrets differing can break authentication or expose inconsistent credentials.';
    if (entry.kind === 'removed') return 'Missing variable may cause tools to fall back to defaults or fail.';
    if (entry.kind === 'added') return 'Extra variable may change behavior of tools that read it.';
    return 'Different values can cause inconsistent builds, tests or deploys.';
  }
  if (entry.category === 'tool') {
    if (entry.kind === 'removed') return 'Missing tool may break scripts, CI or developer workflows.';
    if (entry.kind === 'added') return 'Extra tool may be used unexpectedly or mask a missing dependency.';
    return 'Version mismatch can cause subtle behavior differences between machines.';
  }
  if (entry.category === 'flag') {
    return 'Flag mismatch can change runtime behavior, defaults or feature availability.';
  }
  return 'Alias mismatch changes interactive commands and muscle memory.';
}

function failureModeFor(entry: DriftEntry): string {
  if (entry.category === 'env') {
    if (entry.secret) return 'Authentication/authorization errors or inconsistent credentials.';
    if (entry.key === 'PATH') return 'Command not found or wrong binary executed.';
    if (entry.key === 'DATABASE_URL' || entry.key === 'REDIS_URL') return 'Connection refused or wrong data source.';
    return 'Silent fallback to defaults or startup failure.';
  }
  if (entry.category === 'tool') {
    if (entry.kind === 'removed') return 'Command not found; build/test/deploy failure.';
    return 'Version-specific errors or unexpected output.';
  }
  if (entry.category === 'flag') {
    return 'Feature behaves differently or is unavailable.';
  }
  return 'Confusing CLI behavior; wrong command executed.';
}

/** Generate a plain-language explanation for a single drift entry. */
export function explainEntry(entry: DriftEntry, _ctx: ExplainContext = {}): DriftExplanation {
  return {
    entryId: entry.id,
    why: whyFor(entry),
    impact: impactFor(entry),
    likelyFailureMode: failureModeFor(entry),
  };
}

/** Generate explanations for many entries (deterministic order preserved). */
export function explainEntries(entries: DriftEntry[], ctx: ExplainContext = {}): DriftExplanation[] {
  return entries.map((e) => explainEntry(e, ctx));
}
