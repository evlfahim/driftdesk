import { describe, expect, it } from 'vitest';
import { diffSnapshots, diffSnapshotsFiltered } from '../src/core/diff.js';
import { loadSnapshots } from '../src/core/snapshot.js';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const fixturePath = join(here, 'fixtures', 'two-machines.json');

describe('diffSnapshots', () => {
  it('detects drift across all categories', async () => {
    const [a, b] = await loadSnapshots(fixturePath);
    const entries = diffSnapshots(a, b);
    const ids = entries.map((e) => e.id);
    expect(ids).toContain('env:NODE_ENV');
    expect(ids).toContain('env:API_KEY');
    expect(ids).toContain('alias:ll');
    expect(ids).toContain('tool:node');
    expect(ids).toContain('tool:pnpm');
    expect(ids).toContain('flag:editor');
    expect(ids).toContain('flag:telemetry');
    expect(ids).not.toContain('env:API_BASE_URL');
    expect(ids).not.toContain('alias:g');
    expect(ids).not.toContain('tool:git');
    expect(ids).not.toContain('env:DATABASE_URL');
  });

  it('marks secret entries', async () => {
    const [a, b] = await loadSnapshots(fixturePath);
    const entries = diffSnapshots(a, b);
    const apiKey = entries.find((e) => e.id === 'env:API_KEY');
    expect(apiKey?.secret).toBe(true);
    const nodeEnv = entries.find((e) => e.id === 'env:NODE_ENV');
    expect(nodeEnv?.secret).toBeUndefined();
  });

  it('classifies added/removed/changed correctly', async () => {
    const [a, b] = await loadSnapshots(fixturePath);
    const entries = diffSnapshots(a, b);
    expect(entries.find((e) => e.id === 'tool:pnpm')?.kind).toBe('removed');
    expect(entries.find((e) => e.id === 'tool:node')?.kind).toBe('changed');
    expect(entries.find((e) => e.id === 'flag:telemetry')?.kind).toBe('changed');
  });

  it('is deterministic (sorted by category then key)', async () => {
    const [a, b] = await loadSnapshots(fixturePath);
    const first = diffSnapshots(a, b).map((e) => e.id);
    const second = diffSnapshots(a, b).map((e) => e.id);
    expect(first).toEqual(second);
    const order = { env: 0, alias: 1, tool: 2, flag: 3 } as const;
    const keys = diffSnapshots(a, b).map((e) => `${order[e.category]}:${e.key}`);
    expect(keys).toEqual([...keys].sort());
  });

  it('filters with ignore rules', async () => {
    const [a, b] = await loadSnapshots(fixturePath);
    const filtered = diffSnapshotsFiltered(a, b, [
      { category: 'env', key: 'NODE_ENV' },
      { category: 'flag' },
    ]);
    const ids = filtered.map((e) => e.id);
    expect(ids).not.toContain('env:NODE_ENV');
    expect(ids).not.toContain('flag:editor');
    expect(ids).not.toContain('flag:telemetry');
    expect(ids).toContain('tool:node');
  });

  it('returns empty array for identical snapshots', async () => {
    const [a] = await loadSnapshots(fixturePath);
    expect(diffSnapshots(a, a)).toEqual([]);
  });
});
