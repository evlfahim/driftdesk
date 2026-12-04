import { describe, it, expect } from 'vitest';
import { loadSnapshots, parseSnapshot, captureSnapshot, envFromMap, SnapshotError } from '../src/core/snapshot.js';

describe('snapshot reader', () => {
  it('loads the two-machines fixture', async () => {
    const machines = await loadSnapshots('test/fixtures/two-machines.json');
    expect(machines).toHaveLength(2);
    expect(machines[0].machineId).toBe('laptop-a');
    expect(machines[0].env.map(e => e.name)).toEqual(['API_BASE_URL', 'API_KEY', 'DATABASE_URL', 'NODE_ENV']);
  });

  it('parses a single snapshot from JSON string', () => {
    const s = parseSnapshot(JSON.stringify({ machineId: 'm', label: 'M', capturedAt: '2026-12-04T00:00:00Z', env: [], aliases: [], tools: [], flags: [] }));
    expect(s.machineId).toBe('m');
  });

  it('rejects invalid snapshots', () => {
    expect(() => parseSnapshot('{"machineId":"m"}')).toThrow(SnapshotError);
    expect(() => parseSnapshot('not json')).toThrow(SnapshotError);
  });

  it('captureSnapshot normalizes and sorts', () => {
    const s = captureSnapshot({ machineId: 'm', label: 'M', env: [{ name: 'B', value: '2' }, { name: 'A', value: '1' }] });
    expect(s.env.map(e => e.name)).toEqual(['A', 'B']);
  });

  it('envFromMap marks secrets', () => {
    const env = envFromMap({ A: '1', B: '2' }, ['B']);
    expect(env.find(e => e.name === 'B')?.secret).toBe(true);
    expect(env.find(e => e.name === 'A')?.secret).toBeUndefined();
  });
});

describe('browser-safe loading', () => {
  it('parseSnapshotsText parses multi-machine JSON without fs', async () => {
    const { parseSnapshotsText } = await import('../src/core/snapshot.js');
    const text = JSON.stringify({ machines: [{ machineId: 'm', label: 'M', capturedAt: '2026-12-04T00:00:00Z', env: [], aliases: [], tools: [], flags: [] }] });
    expect(parseSnapshotsText(text)).toHaveLength(1);
  });
  it('loadSnapshots accepts an injected loader', async () => {
    const { loadSnapshots } = await import('../src/core/snapshot.js');
    const text = JSON.stringify({ machineId: 'm', label: 'M', capturedAt: '2026-12-04T00:00:00Z', env: [], aliases: [], tools: [], flags: [] });
    const machines = await loadSnapshots('ignored', () => text);
    expect(machines[0].machineId).toBe('m');
  });
});
