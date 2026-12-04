import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  applyRules,
  buildReport,
  buildRollbackPlan,
  diffSnapshots,
  explainEntries,
  loadSnapshots,
  redactEntry,
  redactSnapshot,
  renderJson,
  renderMarkdown,
} from '../src/core/index.js';

const fixture = JSON.parse(readFileSync('test/fixtures/two-machines.json', 'utf8'));
const [a, b] = fixture.machines;

describe('redaction', () => {
  it('redacts secret env values in a snapshot', () => {
    const r = redactSnapshot(a);
    const db = r.env.find((e) => e.name === 'DATABASE_URL')!;
    expect(db.value).toBe('(secret)');
    expect(r.env.find((e) => e.name === 'NODE_ENV')!.value).toBe('development');
  });

  it('redacts secret drift entry values', () => {
    const entries = diffSnapshots(a, b);
    const secret = entries.find((e) => e.secret)!;
    const r = redactEntry(secret);
    expect(r.valueA).toBe('(secret)');
    expect(r.valueB).toBe('(secret)');
  });
});

describe('reports', () => {
  it('builds a deterministic JSON report with summary', () => {
    const { entries, ignored } = applyRules(diffSnapshots(a, b));
    const explanations = explainEntries(entries);
    const plan = buildRollbackPlan(entries, { referenceMachineId: a.machineId });
    const report = buildReport({ machineA: a, machineB: b, entries, explanations, plan, ignored, generatedAt: '2026-12-04T00:00:00.000Z' });
    expect(report.summary.total).toBe(entries.length);
    expect(report.summary.ignored).toBe(ignored.length);
    expect(report.entries.every((e) => !e.secret || e.valueA === '(secret)' || e.valueA === undefined)).toBe(true);
    const json = renderJson(report);
    expect(json).not.toContain('sk-dev-1234567890abcdef');
    expect(json).not.toContain('sk-dev-fedcba0987654321');
  });

  it('renders markdown with summary and rollback plan', () => {
    const { entries } = applyRules(diffSnapshots(a, b));
    const explanations = explainEntries(entries);
    const plan = buildRollbackPlan(entries, { referenceMachineId: a.machineId });
    const report = buildReport({ machineA: a, machineB: b, entries, explanations, plan, generatedAt: '2026-12-04T00:00:00.000Z' });
    const md = renderMarkdown(report);
    expect(md).toContain('# DriftDesk report');
    expect(md).toContain('## Summary');
    expect(md).toContain('## Rollback plan');
    expect(md).not.toContain('sk-dev-1234567890abcdef');
  });

  it('loads fixture via loadSnapshots', async () => {
    const machines = await loadSnapshots('test/fixtures/two-machines.json');
    expect(machines).toHaveLength(2);
  });
});
