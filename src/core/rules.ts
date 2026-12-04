import type {
  Category,
  DriftEntry,
  IgnoreRule,
  Severity,
} from './types.js';

export const SEVERITY_ORDER: Severity[] = ['info', 'low', 'medium', 'high', 'critical'];

export function severityRank(s: Severity): number {
  return SEVERITY_ORDER.indexOf(s);
}

/** Keys that are treated as high-impact regardless of category. */
const CRITICAL_KEYS = new Set(['PATH', 'NODE_ENV', 'CI', 'SHELL', 'HOME']);
const HIGH_KEYS = new Set(['EDITOR', 'PAGER', 'LANG', 'LC_ALL', 'TZ', 'DATABASE_URL', 'REDIS_URL']);

/**
 * Deterministic severity heuristic for a drift entry.
 * - critical: env var in critical set, or secret env var changed
 * - high: tool removed, flag changed, env removed/added, high-impact key
 * - medium: tool version changed, env changed
 * - low: alias changed/added/removed
 * - info: otherwise
 */
export function severityFor(entry: DriftEntry): Severity {
  if (entry.category === 'env') {
    if (CRITICAL_KEYS.has(entry.key)) return 'critical';
    if (entry.secret && entry.kind === 'changed') return 'critical';
    if (HIGH_KEYS.has(entry.key)) return 'high';
    if (entry.kind === 'removed' || entry.kind === 'added') return 'high';
    return 'medium';
  }
  if (entry.category === 'flag') {
    return entry.kind === 'changed' ? 'high' : 'medium';
  }
  if (entry.category === 'tool') {
    if (entry.kind === 'removed') return 'high';
    if (entry.kind === 'added') return 'medium';
    return 'medium';
  }
  // alias
  return 'low';
}

export function matchesIgnoreRule(entry: DriftEntry, rule: IgnoreRule): boolean {
  if (rule.category && rule.category !== entry.category) return false;
  if (rule.key && rule.key !== entry.key) return false;
  return true;
}

export interface RuleResult {
  kept: DriftEntry[];
  ignored: { entry: DriftEntry; rule: IgnoreRule }[];
}

/** Apply ignore rules; first matching rule wins and is recorded. */
export function applyIgnoreRules(entries: DriftEntry[], rules: IgnoreRule[] = []): RuleResult {
  const kept: DriftEntry[] = [];
  const ignored: { entry: DriftEntry; rule: IgnoreRule }[] = [];
  for (const entry of entries) {
    const rule = rules.find((r) => matchesIgnoreRule(entry, r));
    if (rule) ignored.push({ entry, rule });
    else kept.push(entry);
  }
  return { kept, ignored };
}

export interface ScoredEntry extends DriftEntry {
  severity: Severity;
}

/** Attach severity to each entry (deterministic). */
export function withSeverity(entries: DriftEntry[]): ScoredEntry[] {
  return entries.map((e) => ({ ...e, severity: severityFor(e) }));
}

/** Sort by severity (critical first) then category then key. */
export function sortBySeverity(entries: ScoredEntry[]): ScoredEntry[] {
  const order: Record<Category, number> = { env: 0, alias: 1, tool: 2, flag: 3 };
  return [...entries].sort((x, y) =>
    severityRank(y.severity) - severityRank(x.severity) ||
    order[x.category] - order[y.category] ||
    x.key.localeCompare(y.key));
}

/** Full pipeline: filter ignores, attach severity, sort. */
export function applyRules(entries: DriftEntry[], rules: IgnoreRule[] = []) {
  const { kept, ignored } = applyIgnoreRules(entries, rules);
  const scored = sortBySeverity(withSeverity(kept));
  return { entries: scored, ignored };
}
