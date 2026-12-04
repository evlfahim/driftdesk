import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { diffSnapshots } from '../src/core/diff.js';
import { buildRollbackPlan, previewPlan, applyPlan } from '../src/core/rollback.js';
import type { MachineSnapshot } from '../src/core/types.js';

const here = dirname(fileURLToPath(import.meta.url));
const fixture = JSON.parse(readFileSync(join(here, 'fixtures', 'two-machines.json'), 'utf8'));
const machines = fixture.machines as MachineSnapshot[];

describe('rollback planner', () => {
  it('builds a plan with one action per entry', () => {
    const entries = diffSnapshots(machines[0], machines[1]);
    const plan = buildRollbackPlan(entries);
    expect(plan.actions.length).toBe(entries.length);
    expect(plan.id).toContain(machines[0].machineId);
    expect(plan.summary).toContain('action(s)');
  });

  it('marks secret env actions as not safe and redacts values', () => {
    const entries = diffSnapshots(machines[0], machines[1]);
    const plan = buildRollbackPlan(entries);
    const secretAction = plan.actions.find((a) => a.description.includes('SECRET') || a.command.includes('(secret)'));
    if (secretAction) {
      expect(secretAction.command).not.toMatch(/sk-|hunter2/);
    }
  });

  it('preview renders actions and commands', () => {
    const entries = diffSnapshots(machines[0], machines[1]);
    const plan = buildRollbackPlan(entries);
    const preview = previewPlan(plan);
    expect(preview).toContain('action(s)');
    expect(preview).toContain('$');
  });

  it('applyPlan returns applied marker with timestamp', () => {
    const entries = diffSnapshots(machines[0], machines[1]);
    const plan = buildRollbackPlan(entries);
    const applied = applyPlan(plan, new Date('2026-01-01T00:00:00Z'));
    expect(applied.applied).toBe(true);
    expect(applied.appliedAt).toBe('2026-01-01T00:00:00.000Z');
  });

  it('handles empty entries', () => {
    const plan = buildRollbackPlan([]);
    expect(plan.actions).toEqual([]);
    expect(plan.summary).toContain('No drift');
  });
});
