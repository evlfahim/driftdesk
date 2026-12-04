import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import type { MachineSnapshot } from '../src/core/types';

const fixture = JSON.parse(readFileSync(new URL('./fixtures/two-machines.json', import.meta.url), 'utf8')) as { machines: MachineSnapshot[] };

describe('two-machines fixture', () => {
  it('contains two machines with all four categories', () => {
    expect(fixture.machines).toHaveLength(2);
    for (const m of fixture.machines) {
      expect(m.machineId).toBeTruthy();
      expect(m.capturedAt).toBeTruthy();
      expect(Array.isArray(m.env)).toBe(true);
      expect(Array.isArray(m.aliases)).toBe(true);
      expect(Array.isArray(m.tools)).toBe(true);
      expect(Array.isArray(m.flags)).toBe(true);
    }
  });
  it('has at least one drift per category', () => {
    const [a, b] = fixture.machines;
    expect(a.env.some(e => b.env.find(x => x.name === e.name && x.value !== e.value))).toBe(true);
    expect(a.aliases.some(e => b.aliases.find(x => x.name === e.name && x.command !== e.command))).toBe(true);
    expect(a.tools.some(e => b.tools.find(x => x.name === e.name && x.version !== e.version))).toBe(true);
    expect(a.flags.some(e => b.flags.find(x => x.name === e.name && String(x.value) !== String(e.value)))).toBe(true);
  });
});
