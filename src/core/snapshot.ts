import type {
  EnvVar,
  MachineFlag,
  MachineSnapshot,
  ShellAlias,
  InstalledTool,
} from './types.js';

export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function asString(v: unknown, path: string): string {
  if (typeof v !== 'string') throw new SnapshotError(`${path} must be a string`);
  return v;
}

function parseEnvVar(v: unknown, path: string): EnvVar {
  if (!isRecord(v)) throw new SnapshotError(`${path} must be an object`);
  const name = asString(v.name, `${path}.name`);
  const value = asString(v.value, `${path}.value`);
  const out: EnvVar = { name, value };
  if (v.secret !== undefined) {
    if (typeof v.secret !== 'boolean') throw new SnapshotError(`${path}.secret must be boolean`);
    out.secret = v.secret;
  }
  return out;
}

function parseAlias(v: unknown, path: string): ShellAlias {
  if (!isRecord(v)) throw new SnapshotError(`${path} must be an object`);
  return { name: asString(v.name, `${path}.name`), command: asString(v.command, `${path}.command`) };
}

function parseTool(v: unknown, path: string): InstalledTool {
  if (!isRecord(v)) throw new SnapshotError(`${path} must be an object`);
  const out: InstalledTool = { name: asString(v.name, `${path}.name`), version: asString(v.version, `${path}.version`) };
  if (v.source !== undefined) out.source = asString(v.source, `${path}.source`);
  return out;
}

function parseFlag(v: unknown, path: string): MachineFlag {
  if (!isRecord(v)) throw new SnapshotError(`${path} must be an object`);
  const name = asString(v.name, `${path}.name`);
  const value = v.value;
  if (typeof value !== 'string' && typeof value !== 'boolean' && typeof value !== 'number') {
    throw new SnapshotError(`${path}.value must be string, boolean or number`);
  }
  return { name, value };
}

function parseArray<T>(v: unknown, path: string, parse: (x: unknown, p: string) => T): T[] {
  if (!Array.isArray(v)) throw new SnapshotError(`${path} must be an array`);
  return v.map((item, i) => parse(item, `${path}[${i}]`));
}

/** Validate and normalize a raw snapshot object (e.g. parsed JSON). */
export function validateSnapshot(raw: unknown): MachineSnapshot {
  if (!isRecord(raw)) throw new SnapshotError('snapshot must be an object');
  const machineId = asString(raw.machineId, 'machineId');
  const label = asString(raw.label, 'label');
  const capturedAt = asString(raw.capturedAt, 'capturedAt');
  if (Number.isNaN(Date.parse(capturedAt))) throw new SnapshotError('capturedAt must be a valid ISO 8601 date');
  const env = parseArray(raw.env ?? [], 'env', parseEnvVar);
  const aliases = parseArray(raw.aliases ?? [], 'aliases', parseAlias);
  const tools = parseArray(raw.tools ?? [], 'tools', parseTool);
  const flags = parseArray(raw.flags ?? [], 'flags', parseFlag);
  return normalizeSnapshot({ machineId, label, capturedAt, env, aliases, tools, flags });
}

/** Sort entries deterministically by key so diffs are stable. */
export function normalizeSnapshot(s: MachineSnapshot): MachineSnapshot {
  const byName = <T extends { name: string }>(a: T, b: T) => a.name.localeCompare(b.name);
  return {
    machineId: s.machineId,
    label: s.label,
    capturedAt: s.capturedAt,
    env: [...s.env].sort(byName),
    aliases: [...s.aliases].sort(byName),
    tools: [...s.tools].sort(byName),
    flags: [...s.flags].sort(byName),
  };
}

/** Parse and validate a snapshot from a JSON string. */
export function parseSnapshot(json: string): MachineSnapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch (e) {
    throw new SnapshotError(`invalid JSON: ${(e as Error).message}`);
  }
  return validateSnapshot(raw);
}

export type SnapshotTextLoader = (path: string) => Promise<string> | string;

async function defaultLoader(path: string): Promise<string> {
  try {
    const { readFile } = await import(/* @vite-ignore */ 'node:fs/promises');
    return await readFile(path, 'utf8');
  } catch (e) {
    throw new SnapshotError(`cannot load snapshot file "${path}" without a loader (browser?): pass a SnapshotTextLoader or use parseSnapshotsText()`);
  }
}

/** Parse a snapshot file's text content (single snapshot or { machines: [...] }). */
export function parseSnapshotsText(text: string): MachineSnapshot[] {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (e) {
    throw new SnapshotError(`invalid JSON: ${(e as Error).message}`);
  }
  if (isRecord(raw) && Array.isArray(raw.machines)) {
    return raw.machines.map((m) => validateSnapshot(m));
  }
  return [validateSnapshot(raw)];
}

/** Load and validate a snapshot from a file path. */
export async function loadSnapshot(path: string, loader: SnapshotTextLoader = defaultLoader): Promise<MachineSnapshot> {
  const text = await loader(path);
  return parseSnapshot(text);
}

/** Load a snapshot file that contains either a single snapshot or { machines: [...] }. */
export async function loadSnapshots(path: string, loader: SnapshotTextLoader = defaultLoader): Promise<MachineSnapshot[]> {
  const text = await loader(path);
  return parseSnapshotsText(text);
}

export interface CaptureInput {
  machineId: string;
  label: string;
  capturedAt?: string;
  env?: EnvVar[];
  aliases?: ShellAlias[];
  tools?: InstalledTool[];
  flags?: MachineFlag[];
}

/** Build a normalized snapshot from provided data (e.g. gathered from a live machine). */
export function captureSnapshot(input: CaptureInput): MachineSnapshot {
  return validateSnapshot({
    machineId: input.machineId,
    label: input.label,
    capturedAt: input.capturedAt ?? new Date().toISOString(),
    env: input.env ?? [],
    aliases: input.aliases ?? [],
    tools: input.tools ?? [],
    flags: input.flags ?? [],
  });
}

/** Build env entries from a plain key/value map, marking keys in `secrets` as secret. */
export function envFromMap(map: Record<string, string>, secrets: string[] = []): EnvVar[] {
  const secretSet = new Set(secrets);
  return Object.entries(map).map(([name, value]) => ({
    name,
    value,
    ...(secretSet.has(name) ? { secret: true } : {}),
  }));
}
