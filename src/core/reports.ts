import type {
  DriftEntry,
  DriftExplanation,
  IgnoreRule,
  MachineSnapshot,
  RollbackPlan,
  Severity,
} from './types.js';
import { redactEntry, redactPlan } from './redact.js';

export interface ReportInput {
  machineA: MachineSnapshot;
  machineB: MachineSnapshot;
  entries: (DriftEntry & { severity?: Severity })[];
  explanations?: DriftExplanation[];
  plan?: RollbackPlan;
  ignored?: { entry: DriftEntry; rule: IgnoreRule }[];
  generatedAt?: string;
}

export interface DriftReport {
  generatedAt: string;
  machineA: { machineId: string; label: string; capturedAt: string };
  machineB: { machineId: string; label: string; capturedAt: string };
  summary: {
    total: number;
    bySeverity: Record<string, number>;
    byCategory: Record<string, number>;
    ignored: number;
  };
  entries: (DriftEntry & { severity?: Severity; explanation?: DriftExplanation })[];
  ignored: { entry: DriftEntry; rule: IgnoreRule }[];
  plan?: RollbackPlan;
}

/** Build a deterministic, secret-safe JSON-serializable report. */
export function buildReport(input: ReportInput): DriftReport {
  const generatedAt = input.generatedAt ?? new Date().toISOString();
  const explanations = new Map((input.explanations ?? []).map((x) => [x.entryId, x]));
  const entries = input.entries.map((e) => {
    const redacted = redactEntry(e);
    const explanation = explanations.get(e.id);
    return explanation ? { ...redacted, explanation } : redacted;
  });
  const bySeverity: Record<string, number> = {};
  const byCategory: Record<string, number> = {};
  for (const e of entries) {
    const sev = e.severity ?? 'info';
    bySeverity[sev] = (bySeverity[sev] ?? 0) + 1;
    byCategory[e.category] = (byCategory[e.category] ?? 0) + 1;
  }
  return {
    generatedAt,
    machineA: { machineId: input.machineA.machineId, label: input.machineA.label, capturedAt: input.machineA.capturedAt },
    machineB: { machineId: input.machineB.machineId, label: input.machineB.label, capturedAt: input.machineB.capturedAt },
    summary: {
      total: entries.length,
      bySeverity,
      byCategory,
      ignored: input.ignored?.length ?? 0,
    },
    entries,
    ignored: (input.ignored ?? []).map((x) => ({ entry: redactEntry(x.entry), rule: x.rule })),
    ...(input.plan ? { plan: redactPlan(input.plan) } : {}),
  };
}

/** Render a report as Markdown. */
export function renderMarkdown(report: DriftReport): string {
  const lines: string[] = [];
  lines.push(`# DriftDesk report`);
  lines.push('');
  lines.push(`- Generated: ${report.generatedAt}`);
  lines.push(`- Reference: ${report.machineA.label} (\`${report.machineA.machineId}\`) — captured ${report.machineA.capturedAt}`);
  lines.push(`- Target: ${report.machineB.label} (\`${report.machineB.machineId}\`) — captured ${report.machineB.capturedAt}`);
  lines.push('');
  lines.push(`## Summary`);
  lines.push('');
  lines.push(`- Total drift entries: ${report.summary.total}`);
  lines.push(`- Ignored: ${report.summary.ignored}`);
  const sev = Object.entries(report.summary.bySeverity).sort((a, b) => b[1] - a[1]);
  if (sev.length) lines.push(`- By severity: ${sev.map(([k, v]) => `${k}=${v}`).join(', ')}`);
  const cat = Object.entries(report.summary.byCategory).sort((a, b) => b[1] - a[1]);
  if (cat.length) lines.push(`- By category: ${cat.map(([k, v]) => `${k}=${v}`).join(', ')}`);
  lines.push('');
  lines.push(`## Drift entries`);
  lines.push('');
  if (report.entries.length === 0) {
    lines.push('No drift detected.');
  } else {
    for (const e of report.entries) {
      const sev = e.severity ? `**[${e.severity}]** ` : '';
      lines.push(`### ${sev}${e.category}:${e.key} (${e.kind})`);
      const vals = e.kind === 'added'
        ? `added: ${e.valueB ?? '(none)'}`
        : e.kind === 'removed'
          ? `removed (was ${e.valueA ?? '(none)'})`
          : `${e.valueA ?? '(none)'} -> ${e.valueB ?? '(none)'}`;
      lines.push(`- ${vals}`);
      if (e.explanation) {
        lines.push(`- Why: ${e.explanation.why}`);
        lines.push(`- Impact: ${e.explanation.impact}`);
        lines.push(`- Likely failure: ${e.explanation.likelyFailureMode}`);
      }
      lines.push('');
    }
  }
  if (report.ignored.length) {
    lines.push(`## Ignored`);
    lines.push('');
    for (const x of report.ignored) {
      lines.push(`- ${x.entry.category}:${x.entry.key} (${x.entry.kind}) — rule: ${JSON.stringify(x.rule)}`);
    }
    lines.push('');
  }
  if (report.plan) {
    lines.push(`## Rollback plan`);
    lines.push('');
    lines.push(report.plan.summary);
    lines.push('');
    for (const a of report.plan.actions) {
      lines.push(`- [${a.safe ? 'safe' : 'review'}] ${a.description}`);
      lines.push(`  - \`$ ${a.command}\``);
    }
    lines.push('');
  }
  return lines.join('\n');
}

/** Serialize a report to JSON. */
export function renderJson(report: DriftReport): string {
  return JSON.stringify(report, null, 2);
}

/** Serialize a report to Markdown. */
export function renderMarkdownFile(report: DriftReport): string {
  return renderMarkdown(report);
}
