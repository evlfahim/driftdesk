import { describe, it, expect } from 'vitest';
import { explainEntry, explainEntries } from '../src/core/explain.js';
import type { DriftEntry } from '../src/core/types.js';

const base: DriftEntry = {
  id: 'env:PATH', category: 'env', key: 'PATH', kind: 'changed',
  machineA: 'a', machineB: 'b', valueA: '/usr/bin', valueB: '/usr/local/bin',
};

describe('explainEntry', () => {
  it('explains known env key with why/impact/failure', () => {
    const ex = explainEntry(base);
    expect(ex.entryId).toBe('env:PATH');
    expect(ex.why).toContain('PATH');
    expect(ex.impact).toBeTruthy();
    expect(ex.likelyFailureMode).toContain('Command not found');
  });

  it('redacts secret values', () => {
    const ex = explainEntry({ ...base, key: 'API_KEY', secret: true, valueA: 'x', valueB: 'y' });
    expect(ex.why).not.toContain('"x"');
    expect(ex.why).toContain('(secret)');
  });

  it('explains tool removed', () => {
    const ex = explainEntry({ id: 'tool:docker', category: 'tool', key: 'docker', kind: 'removed', machineA: 'a', machineB: 'b', valueA: '24.0' });
    expect(ex.why).toContain('Docker');
    expect(ex.likelyFailureMode).toContain('Command not found');
  });

  it('explains alias added', () => {
    const ex = explainEntry({ id: 'alias:g', category: 'alias', key: 'g', kind: 'added', machineA: 'a', machineB: 'b', valueB: 'git' });
    expect(ex.why).toContain('alias');
    expect(ex.impact).toBeTruthy();
  });

  it('explains flag changed', () => {
    const ex = explainEntry({ id: 'flag:dark', category: 'flag', key: 'dark', kind: 'changed', machineA: 'a', machineB: 'b', valueA: 'true', valueB: 'false' });
    expect(ex.why).toContain('flag');
    expect(ex.likelyFailureMode).toBeTruthy();
  });

  it('explainEntries preserves order', () => {
    const entries = [base, { ...base, id: 'env:HOME', key: 'HOME' }];
    const out = explainEntries(entries);
    expect(out.map((e) => e.entryId)).toEqual(['env:PATH', 'env:HOME']);
  });
});
