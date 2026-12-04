import type { DriftEntry, RollbackAction, RollbackPlan } from './types.js';

export interface RollbackOptions {
  /** Reference machine id; plan aligns the other machine to this one. Defaults to entries' machineA. */
  referenceMachineId?: string;
}

function redact(value: string | undefined, secret?: boolean): string {
  if (value === undefined) return '';
  if (secret) return '(secret)';
  return value;
}

function shellQuote(value: string): string {
  return `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\$/g, '\\$').replace(/`/g, '\\`')}"`;
}

function actionFor(entry: DriftEntry, index: number): RollbackAction {
  const id = `act-${index + 1}`;
  const ref = entry.valueA;
  const cur = entry.valueB;
  switch (entry.category) {
    case 'env': {
      if (entry.kind === 'added') {
        return { id, entryId: entry.id, description: `Remove extra env var ${entry.key} from ${entry.machineB}`, command: `unset ${entry.key}`, safe: true };
      }
      if (entry.kind === 'removed') {
        return { id, entryId: entry.id, description: `Set ${entry.key} on ${entry.machineB} to match ${entry.machineA}`, command: `export ${entry.key}=${shellQuote(redact(ref, entry.secret))}`, safe: !entry.secret };
      }
      return { id, entryId: entry.id, description: `Align ${entry.key} on ${entry.machineB} with ${entry.machineA}`, command: `export ${entry.key}=${shellQuote(redact(ref, entry.secret))}`, safe: !entry.secret };
    }
    case 'alias': {
      if (entry.kind === 'added') {
        return { id, entryId: entry.id, description: `Remove extra alias ${entry.key} from ${entry.machineB}`, command: `# remove alias ${entry.key}`, safe: true };
      }
      if (entry.kind === 'removed') {
        return { id, entryId: entry.id, description: `Add alias ${entry.key} on ${entry.machineB}`, command: `alias ${entry.key}=${shellQuote(ref ?? '')}`, safe: true };
      }
      return { id, entryId: entry.id, description: `Align alias ${entry.key} on ${entry.machineB} with ${entry.machineA}`, command: `alias ${entry.key}=${shellQuote(ref ?? '')}`, safe: true };
    }
    case 'tool': {
      if (entry.kind === 'added') {
        return { id, entryId: entry.id, description: `Remove extra tool ${entry.key} from ${entry.machineB}`, command: `# uninstall ${entry.key}`, safe: false };
      }
      if (entry.kind === 'removed') {
        return { id, entryId: entry.id, description: `Install ${entry.key}@${ref ?? 'latest'} on ${entry.machineB}`, command: `# install ${entry.key}@${ref ?? 'latest'}`, safe: false };
      }
      return { id, entryId: entry.id, description: `Align ${entry.key} on ${entry.machineB} with ${entry.machineA}`, command: `# install ${entry.key}@${ref ?? 'latest'}`, safe: false };
    }
    case 'flag': {
      if (entry.kind === 'added') {
        return { id, entryId: entry.id, description: `Remove extra flag ${entry.key} from ${entry.machineB}`, command: `# unset flag ${entry.key}`, safe: false };
      }
      if (entry.kind === 'removed') {
        return { id, entryId: entry.id, description: `Set flag ${entry.key} on ${entry.machineB}`, command: `# set ${entry.key}=${ref ?? ''}`, safe: false };
      }
      return { id, entryId: entry.id, description: `Align flag ${entry.key} on ${entry.machineB} with ${entry.machineA}`, command: `# set ${entry.key}=${ref ?? ''}`, safe: false };
    }
  }
}

/** Build a deterministic rollback plan from drift entries. */
export function buildRollbackPlan(entries: DriftEntry[], opts: RollbackOptions = {}): RollbackPlan {
  const actions = entries.map((e, i) => actionFor(e, i));
  const safeCount = actions.filter((a) => a.safe).length;
  const ref = opts.referenceMachineId ?? entries[0]?.machineA ?? 'reference';
  const target = entries[0]?.machineB ?? 'target';
  const summary = actions.length === 0
    ? 'No drift detected; nothing to roll back.'
    : `${actions.length} action(s) to align ${target} with ${ref} (${safeCount} safe, ${actions.length - safeCount} need review).`;
  return {
    id: `plan-${ref}-vs-${target}`,
    summary,
    actions,
  };
}

/** Render a human-readable preview of a plan. */
export function previewPlan(plan: RollbackPlan): string {
  const lines = [plan.summary, ''];
  for (const a of plan.actions) {
    lines.push(`[${a.safe ? 'safe' : 'review'}] ${a.description}`);
    lines.push(`    $ ${a.command}`);
  }
  return lines.join('\n');
}

export interface AppliedPlan {
  plan: RollbackPlan;
  appliedAt: string;
  applied: boolean;
}

/** Apply a plan (in-memory; the CLI/UI decides how to execute commands). */
export function applyPlan(plan: RollbackPlan, now: Date = new Date()): AppliedPlan {
  return { plan, appliedAt: now.toISOString(), applied: true };
}
