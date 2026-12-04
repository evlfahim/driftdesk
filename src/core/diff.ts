import type {
  Category,
  DriftEntry,
  MachineSnapshot,
} from './types.js';

function valueOf(v: unknown): string {
  if (typeof v === 'boolean') return v ? 'true' : 'false';
  if (v === null || v === undefined) return '';
  return String(v);
}

function compareCategory<T extends { name: string }>(
  category: Category,
  a: T[],
  b: T[],
  machineA: string,
  machineB: string,
  valueOfItem: (item: T) => string,
  isSecret?: (item: T) => boolean,
): DriftEntry[] {
  const mapA = new Map(a.map((x) => [x.name, x]));
  const mapB = new Map(b.map((x) => [x.name, x]));
  const keys = new Set([...mapA.keys(), ...mapB.keys()]);
  const entries: DriftEntry[] = [];
  for (const key of [...keys].sort((x, y) => x.localeCompare(y))) {
    const itemA = mapA.get(key);
    const itemB = mapB.get(key);
    const id = `${category}:${key}`;
    if (itemA && !itemB) {
      entries.push({
        id, category, key, kind: 'removed', machineA, machineB,
        valueA: valueOfItem(itemA), valueB: undefined,
        ...(isSecret?.(itemA) ? { secret: true } : {}),
      });
    } else if (!itemA && itemB) {
      entries.push({
        id, category, key, kind: 'added', machineA, machineB,
        valueA: undefined, valueB: valueOfItem(itemB),
        ...(isSecret?.(itemB) ? { secret: true } : {}),
      });
    } else if (itemA && itemB) {
      const va = valueOfItem(itemA);
      const vb = valueOfItem(itemB);
      if (va !== vb) {
        entries.push({
          id, category, key, kind: 'changed', machineA, machineB,
          valueA: va, valueB: vb,
          ...((isSecret?.(itemA) || isSecret?.(itemB)) ? { secret: true } : {}),
        });
      }
    }
  }
  return entries;
}

/** Deterministic diff between two snapshots. Entries sorted by category then key. */
export function diffSnapshots(a: MachineSnapshot, b: MachineSnapshot): DriftEntry[] {
  const entries: DriftEntry[] = [
    ...compareCategory('env', a.env, b.env, a.machineId, b.machineId,
      (x) => x.value, (x) => !!x.secret),
    ...compareCategory('alias', a.aliases, b.aliases, a.machineId, b.machineId,
      (x) => x.command),
    ...compareCategory('tool', a.tools, b.tools, a.machineId, b.machineId,
      (x) => x.version),
    ...compareCategory('flag', a.flags, b.flags, a.machineId, b.machineId,
      (x) => valueOf(x.value)),
  ];
  const order: Record<Category, number> = { env: 0, alias: 1, tool: 2, flag: 3 };
  return entries.sort((x, y) =>
    order[x.category] - order[y.category] || x.key.localeCompare(y.key));
}

/** Convenience: diff two snapshots and filter out entries matching ignore rules. */
export function diffSnapshotsFiltered(
  a: MachineSnapshot,
  b: MachineSnapshot,
  ignores: { category?: Category; key?: string }[] = [],
): DriftEntry[] {
  const all = diffSnapshots(a, b);
  return all.filter((e) => !ignores.some((r) =>
    (!r.category || r.category === e.category) && (!r.key || r.key === e.key)));
}
