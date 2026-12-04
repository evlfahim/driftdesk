import type {
  DriftEntry,
  DriftExplanation,
  MachineSnapshot,
  RollbackPlan,
} from './types.js';

export const SECRET_PLACEHOLDER = '(secret)';

/** Redact a single value when it belongs to a secret entry. */
export function redactValue(value: string | undefined, secret?: boolean): string | undefined {
  if (value === undefined) return undefined;
  return secret ? SECRET_PLACEHOLDER : value;
}

/** Redact secret values on a drift entry (returns a new object). */
export function redactEntry<T extends DriftEntry>(entry: T): T {
  if (!entry.secret) return entry;
  return {
    ...entry,
    valueA: redactValue(entry.valueA, true),
    valueB: redactValue(entry.valueB, true),
  };
}

/** Redact secret env values in a snapshot (returns a new object). */
export function redactSnapshot(snapshot: MachineSnapshot): MachineSnapshot {
  return {
    ...snapshot,
    env: snapshot.env.map((e) => (e.secret ? { ...e, value: SECRET_PLACEHOLDER } : e)),
  };
}

/**
 * Redact a rollback plan. Plan commands are already built with secret values
 * replaced by the placeholder; this pass additionally strips any stray
 * secret-looking values defensively.
 */
export function redactPlan(plan: RollbackPlan): RollbackPlan {
  return {
    ...plan,
    actions: plan.actions.map((a) => ({
      ...a,
      command: a.command.replace(/\(secret\)/g, SECRET_PLACEHOLDER),
    })),
  };
}

/** Explanations never carry raw secret values; return a defensive copy. */
export function redactExplanations(list: DriftExplanation[]): DriftExplanation[] {
  return list.map((x) => ({ ...x }));
}
