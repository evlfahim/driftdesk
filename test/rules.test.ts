import { describe, it, expect } from 'vitest';
import { diffSnapshots } from '../src/core/diff.js';
import {
  severityFor, applyIgnoreRules, applyRules, sortBySeverity, withSeverity,
} from '../src/core/rules.js';
import { loadSnapshots } from '../src/core/snapshot.js';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const fixture = join(here, 'fixtures', 'two-machines.json');

describe('rules', () => {
  it('assigns critical severity to critical env keys', () => {
    expect(severityFor({ id: 'env:PATH', category: 'env', key: 'PATH', kind: 'changed', machineA: 'a', machineB: 'b' })).toBe('critical');
  });
  it('assigns high severity to removed tools', () => {
    expect(severityFor({ id: 'tool:x', category: 'tool', key: 'x', kind: 'removed', machineA: 'a', machineB: 'b' })).toBe('high');
  });
  it('assigns low severity to alias drift', () => {
    expect(severityFor({ id: 'alias:g', category: 'alias', key: 'g', kind: 'changed', machineA: 'a', machineB: 'b' })).toBe('low');
  });
  it('applies ignore rules and records matches', () => {
    const entries = [
      { id: 'env:A', category: 'env' as const, key: 'A', kind: 'changed' as const, machineA: 'a', machineB: 'b' },
      { id: 'env:B', category: 'env' as const, key: 'B', kind: 'changed' as const, machineA: 'a', machineB: 'b' },
    ];
    const { kept, ignored } = applyIgnoreRules(entries, [{ category: 'env', key: 'A', reason: 'expected' }]);
    expect(kept.map((e) => e.key)).toEqual(['B']);
    expect(ignored).toHaveLength(1);
    expect(ignored[0].rule.reason).toBe('expected');
  });
  it('sorts by severity critical first', () => {
    const scored = withSeverity([
      { id: 'alias:a', category: 'alias', key: 'a', kind: 'changed', machineA: 'a', machineB: 'b' },
      { id: 'env:PATH', category: 'env', key: 'PATH', kind: 'changed', machineA: 'a', machineB: 'b' },
    ]);
    const sorted = sortBySeverity(scored);
    expect(sorted[0].key).toBe('PATH');
  });
  it('applyRules filters and scores fixture drift', async () => {
    const [a, b] = await loadSnapshots(fixture);
    const diff = diffSnapshots(a, b);
    const { entries, ignored } = applyRules(diff, [{ category: 'alias', reason: 'cosmetic' }]);
    expect(ignored.every((i) => i.entry.category === 'alias')).toBe(true);
    expect(entries.every((e) => e.severity)).toBe(true);
    const ranks = entries.map((e) => ['info','low','medium','high','critical'].indexOf(e.severity));
    expect([...ranks].sort((x, y) => y - x)).toEqual(ranks);
  });
});
