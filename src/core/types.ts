export type Severity = 'info' | 'low' | 'medium' | 'high' | 'critical';

export type Category = 'env' | 'alias' | 'tool' | 'flag';

export interface EnvVar {
  name: string;
  value: string;
  secret?: boolean;
}

export interface ShellAlias {
  name: string;
  command: string;
}

export interface InstalledTool {
  name: string;
  version: string;
  source?: string;
}

export interface MachineFlag {
  name: string;
  value: string | boolean | number;
}

export interface MachineSnapshot {
  machineId: string;
  label: string;
  capturedAt: string; // ISO 8601
  env: EnvVar[];
  aliases: ShellAlias[];
  tools: InstalledTool[];
  flags: MachineFlag[];
}

export type ChangeKind = 'added' | 'removed' | 'changed';

export interface DriftEntry {
  id: string;
  category: Category;
  key: string;
  kind: ChangeKind;
  machineA: string;
  machineB: string;
  valueA?: string;
  valueB?: string;
  secret?: boolean;
}

export interface IgnoreRule {
  category?: Category;
  key?: string;
  reason?: string;
}

export interface DriftExplanation {
  entryId: string;
  why: string;
  impact: string;
  likelyFailureMode: string;
}

export interface RollbackAction {
  id: string;
  entryId: string;
  description: string;
  command: string;
  safe: boolean;
}

export interface RollbackPlan {
  id: string;
  summary: string;
  actions: RollbackAction[];
}

export interface DiffOptions {
  ignores?: IgnoreRule[];
}
