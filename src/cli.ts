#!/usr/bin/env node
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  applyRules,
  buildRollbackPlan,
  captureSnapshot,
  diffSnapshots,
  envFromMap,
  explainEntries,
  loadSnapshots,
  previewPlan,
  redactSnapshot,
  buildReport,
  renderJson,
  renderMarkdown,
  type DriftEntry,
  type IgnoreRule,
  type MachineSnapshot,
} from './core/index.js';

interface CliArgs {
  command: string;
  flags: Record<string, string | boolean>;
}

function parseArgs(argv: string[]): CliArgs {
  const [command = '', ...rest] = argv;
  const flags: Record<string, string | boolean> = {};
  for (let i = 0; i < rest.length; i++) {
    const arg = rest[i];
    if (arg.startsWith('--')) {
      const key = arg.slice(2);
      const next = rest[i + 1];
      if (next !== undefined && !next.startsWith('--')) {
        flags[key] = next;
        i++;
      } else {
        flags[key] = true;
      }
    }
  }
  return { command, flags };
}

function usage(): string {
  return [
    'driftdesk - local-first drift desk',
    '',
    'Usage:',
    '  driftdesk snapshot [--file <path>] [--out <path>] [--machine-id <id>] [--label <label>] [--secrets <csv>]',
    '  driftdesk diff     --a <file> --b <file> [--machine-a <id|idx>] [--machine-b <id|idx>] [--ignores <json-file>] [--format json|text]',
    '  driftdesk explain  --a <file> --b <file> [--machine-a <id|idx>] [--machine-b <id|idx>] [--ignores <json-file>] [--format json|text]',
    '  driftdesk rollback --a <file> --b <file> [--machine-a <id|idx>] [--machine-b <id|idx>] [--ignores <json-file>] [--format json|text]',
    '  driftdesk report   --a <file> --b <file> [--machine-a <id|idx>] [--machine-b <id|idx>] [--ignores <json-file>] [--format json|markdown] [--out <path>]',
    '',
    'Files may contain a single snapshot or { "machines": [...] }.',
  ].join('\n');
}

function pickMachine(machines: MachineSnapshot[], sel: string | undefined, path: string, role: string): MachineSnapshot {
  if (machines.length === 1) return machines[0];
  if (!sel) {
    throw new Error(`${path} contains ${machines.length} machines; pass --machine-${role} <machineId|index> to select one`);
  }
  const byId = machines.find((m) => m.machineId === sel);
  if (byId) return byId;
  const idx = Number(sel);
  if (Number.isInteger(idx) && idx >= 1 && idx <= machines.length) return machines[idx - 1];
  throw new Error(`${path}: no machine matching "${sel}" (use a machineId or 1-based index)`);
}

async function loadPair(flags: Record<string, string | boolean>): Promise<[MachineSnapshot, MachineSnapshot]> {
  const aPath = flags.a as string | undefined;
  const bPath = flags.b as string | undefined;
  if (aPath && bPath) {
    if (aPath === bPath) {
      const machines = await loadSnapshots(aPath);
      if (machines.length < 2) throw new Error(`${aPath} must contain at least 2 machines to diff`);
      const selA = flags['machine-a'] as string | undefined;
      const selB = flags['machine-b'] as string | undefined;
      const a = selA ? pickMachine(machines, selA, aPath, 'a') : machines[0];
      const b = selB ? pickMachine(machines, selB, aPath, 'b') : machines[1];
      return [a, b];
    }
    const aMachines = await loadSnapshots(aPath);
    const bMachines = await loadSnapshots(bPath);
    const a = pickMachine(aMachines, flags['machine-a'] as string | undefined, aPath, 'a');
    const b = pickMachine(bMachines, flags['machine-b'] as string | undefined, bPath, 'b');
    return [a, b];
  }
  if (aPath && !bPath) {
    const machines = await loadSnapshots(aPath);
    if (machines.length < 2) throw new Error(`${aPath} must contain at least 2 machines`);
    return [machines[0], machines[1]];
  }
  throw new Error('provide --a and --b, or a single --a file containing { "machines": [...] }');
}

function loadIgnores(flags: Record<string, string | boolean>): IgnoreRule[] {
  const path = flags.ignores as string | undefined;
  if (!path) return [];
  const text = readFileSync(path, 'utf8');
  if (!text.trim()) return [];
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (e) {
    throw new Error(`ignores file ${path} is not valid JSON: ${(e as Error).message}`);
  }
  if (!Array.isArray(raw)) throw new Error(`ignores file ${path} must contain a JSON array`);
  return raw as IgnoreRule[];
}

function redactValue(v: string | undefined, secret?: boolean): string {
  if (v === undefined) return '(none)';
  return secret ? '(secret)' : v;
}

function redactEntry<T extends DriftEntry>(e: T): T {
  if (!e.secret) return e;
  return { ...e, valueA: e.valueA === undefined ? undefined : '(secret)', valueB: e.valueB === undefined ? undefined : '(secret)' };
}

function formatText(entries: (DriftEntry & { severity?: string })[]): string {
  if (entries.length === 0) return 'No drift detected.';
  const lines: string[] = [];
  for (const e of entries) {
    const sev = e.severity ? `[${e.severity}] ` : '';
    const vals = e.kind === 'added'
      ? `added: ${redactValue(e.valueB, e.secret)}`
      : e.kind === 'removed'
        ? `removed (was ${redactValue(e.valueA, e.secret)})`
        : `${redactValue(e.valueA, e.secret)} -> ${redactValue(e.valueB, e.secret)}`;
    lines.push(`${sev}${e.category}:${e.key} (${e.kind}) ${vals}`);
  }
  return lines.join('\n');
}

async function cmdSnapshot(flags: Record<string, string | boolean>): Promise<string> {
  const file = flags.file as string | undefined;
  let snapshot: MachineSnapshot;
  if (file) {
    const machines = await loadSnapshots(file);
    const sel = flags['machine-id'] as string | undefined;
    if (machines.length > 1) {
      if (sel) {
        const idx = Number(sel);
        const byId = machines.find((m) => m.machineId === sel);
        const byIdx = Number.isInteger(idx) && idx >= 1 && idx <= machines.length ? machines[idx - 1] : undefined;
        const picked = byId ?? byIdx;
        if (!picked) throw new Error(`${file}: no machine matching "${sel}"`);
        snapshot = picked;
      } else {
        console.error(`driftdesk: warning: ${file} contains ${machines.length} machines; using the first (${machines[0].machineId}); pass --machine-id to select one`);
        snapshot = machines[0];
      }
    } else {
      snapshot = machines[0];
    }
  } else {
    const secrets = ((flags.secrets as string | undefined) ?? '').split(',').map((s) => s.trim()).filter(Boolean);
    const env = envFromMap(process.env as Record<string, string>, secrets);
    snapshot = captureSnapshot({
      machineId: (flags['machine-id'] as string | undefined) ?? 'local',
      label: (flags.label as string | undefined) ?? 'Local machine',
      env,
    });
  }
  const out = flags.out as string | undefined;
  const json = JSON.stringify(redactSnapshot(snapshot), null, 2);
  if (out) writeFileSync(out, json + '\n');
  return json;
}

async function cmdDiff(flags: Record<string, string | boolean>): Promise<string> {
  const [a, b] = await loadPair(flags);
  const ignores = loadIgnores(flags);
  const { entries } = applyRules(diffSnapshots(a, b), ignores);
  if (flags.format === 'json') return JSON.stringify(entries.map(redactEntry), null, 2);
  return formatText(entries);
}

async function cmdExplain(flags: Record<string, string | boolean>): Promise<string> {
  const [a, b] = await loadPair(flags);
  const ignores = loadIgnores(flags);
  const { entries } = applyRules(diffSnapshots(a, b), ignores);
  const explanations = explainEntries(entries);
  const byId = new Map(explanations.map((x) => [x.entryId, x]));
  if (flags.format === 'json') {
    return JSON.stringify(entries.map((e) => ({ ...redactEntry(e), explanation: byId.get(e.id) })), null, 2);
  }
  if (entries.length === 0) return 'No drift detected.';
  const lines: string[] = [];
  for (const e of entries) {
    const x = byId.get(e.id)!;
    lines.push(`[${e.severity}] ${e.category}:${e.key} (${e.kind})`);
    lines.push(`  why: ${x.why}`);
    lines.push(`  impact: ${x.impact}`);
    lines.push(`  likely failure: ${x.likelyFailureMode}`);
  }
  return lines.join('\n');
}

async function cmdReport(flags: Record<string, string | boolean>): Promise<string> {
  const [a, b] = await loadPair(flags);
  const ignores = loadIgnores(flags);
  const { entries, ignored } = applyRules(diffSnapshots(a, b), ignores);
  const explanations = explainEntries(entries);
  const plan = buildRollbackPlan(entries, { referenceMachineId: a.machineId });
  const report = buildReport({ machineA: a, machineB: b, entries, explanations, plan, ignored });
  const format = (flags.format as string | undefined) ?? 'markdown';
  const out = flags.out as string | undefined;
  const text = format === 'json' ? renderJson(report) : renderMarkdown(report);
  if (out) writeFileSync(out, text + '\n');
  return text;
}

async function cmdRollback(flags: Record<string, string | boolean>): Promise<string> {
  const [a, b] = await loadPair(flags);
  const ignores = loadIgnores(flags);
  const { entries } = applyRules(diffSnapshots(a, b), ignores);
  const plan = buildRollbackPlan(entries, { referenceMachineId: a.machineId });
  if (flags.format === 'json') return JSON.stringify(plan, null, 2);
  return previewPlan(plan);
}

export async function run(argv: string[]): Promise<number> {
  const { command, flags } = parseArgs(argv);
  try {
    let out: string;
    switch (command) {
      case 'snapshot': out = await cmdSnapshot(flags); break;
      case 'diff': out = await cmdDiff(flags); break;
      case 'explain': out = await cmdExplain(flags); break;
      case 'rollback': out = await cmdRollback(flags); break;
      case 'report': out = await cmdReport(flags); break;
      case 'help': case '--help': case '-h': case '':
        console.log(usage());
        return 0;
      default:
        console.error(`Unknown command: ${command}\n\n${usage()}`);
        return 2;
    }
    console.log(out);
    return 0;
  } catch (e) {
    console.error(`driftdesk: ${(e as Error).message}`);
    return 1;
  }
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  run(process.argv.slice(2)).then((code) => process.exit(code)).catch((e) => { console.error(`driftdesk: ${(e as Error).message}`); process.exit(1); });
}
