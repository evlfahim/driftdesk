import * as vscode from 'vscode';

type Core = typeof import('../../dist/core/index.js');

async function loadCore(): Promise<Core> {
  return await import('../../dist/core/index.js');
}

function loadFixture(): { a: any; b: any } | undefined {
  const cfg = vscode.workspace.getConfiguration('driftdesk');
  const refPath = cfg.get<string>('referenceSnapshot');
  const targetPath = cfg.get<string>('targetSnapshot');
  const fs = require('fs');
  const path = require('path');
  const root = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath ?? process.cwd();
  const resolve = (p: string) => (path.isAbsolute(p) ? p : path.join(root, p));
  try {
    if (refPath && targetPath) {
      const a = JSON.parse(fs.readFileSync(resolve(refPath), 'utf8'));
      const b = JSON.parse(fs.readFileSync(resolve(targetPath), 'utf8'));
      return { a, b };
    }
  } catch { /* fall through to fixture */ }
  try {
    const raw = JSON.parse(fs.readFileSync(path.join(root, 'test', 'fixtures', 'two-machines.json'), 'utf8'));
    return { a: raw.machines[0], b: raw.machines[1] };
  } catch {
    return undefined;
  }
}

export async function activate(context: vscode.ExtensionContext) {
  const disposable = vscode.commands.registerCommand('driftdesk.showDrift', async () => {
    const core = await loadCore();
    const loaded = loadFixture();
    if (!loaded) {
      vscode.window.showErrorMessage('DriftDesk: no snapshots found. Configure driftdesk.referenceSnapshot/targetSnapshot or add test/fixtures/two-machines.json.');
      return;
    }
    const entries = core.diffSnapshots(loaded.a, loaded.b);
    const { entries: active, ignored } = core.applyRules(entries);
    const explanations = core.explainEntries(active);
    const plan = core.buildRollbackPlan(active, { referenceMachineId: loaded.a.machineId });
    const preview = core.previewPlan(plan);

    const panel = vscode.window.createWebviewPanel('driftdesk', 'DriftDesk', vscode.ViewColumn.One, { enableScripts: false });
    panel.webview.html = renderHtml({ entries: active, ignored, explanations, preview, plan });
  });
  context.subscriptions.push(disposable);
}

export function deactivate() {}

function esc(s: unknown): string {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' } as any)[c]);
}

function renderHtml(d: { entries: any[]; ignored: any[]; explanations: any[]; preview: string; plan: any }): string {
  const rows = d.entries.map((e, i) => {
    const ex = d.explanations[i];
    return `<tr>
      <td><span class="sev">${esc(e.severity ?? e.category)}</span></td>
      <td><b>${esc(e.key)}</b><br><small>${esc(e.kind)}</small></td>
      <td>${esc(e.valueA)} → ${esc(e.valueB)}</td>
      <td>${esc(ex?.why ?? '')}<br><small>${esc(ex?.impact ?? '')}</small></td>
    </tr>`;
  }).join('');
  const ignored = d.ignored.length ? `<h3>Ignored (${d.ignored.length})</h3><ul>${d.ignored.map(i => `<li>${esc(i.entry.key)}</li>`).join('')}</ul>` : '';
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
    body { font-family: var(--vscode-font-family); background: var(--vscode-editor-background); color: var(--vscode-editor-foreground); padding: 16px; }
    table { width: 100%; border-collapse: collapse; } td, th { text-align: left; padding: 8px; border-bottom: 1px solid var(--vscode-panel-border); vertical-align: top; }
    .sev { background: var(--vscode-badge-background); color: var(--vscode-badge-foreground); padding: 2px 6px; border-radius: 4px; font-size: 11px; }
    pre { background: var(--vscode-textCodeBlock-background); padding: 12px; border-radius: 6px; white-space: pre-wrap; }
  </style></head><body>
    <h1>DriftDesk</h1>
    <p>${d.entries.length} drift entr${d.entries.length === 1 ? 'y' : 'ies'} · ${d.ignored.length} ignored</p>
    <table><thead><tr><th>Category</th><th>Key</th><th>Values</th><th>Why</th></tr></thead><tbody>${rows}</tbody></table>
    ${ignored}
    <h2>Rollback plan</h2><pre>${esc(d.preview)}</pre>
  </body></html>`;
}
