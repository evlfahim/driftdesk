# DriftDesk

A local-first drift desk that compares env vars, shell aliases, installed tools and flags across machines — explains *why* each difference matters, and ends in a one-click rollback plan.

![DriftDesk desktop](docs/screenshots/desktop.png)

![DriftDesk mobile](docs/screenshots/mobile.png)

## Why DriftDesk

| Alternative | What it does | What DriftDesk adds |
| --- | --- | --- |
| `.env` dumps | Lists values | Explains *why* each difference matters and the likely failure mode |
| Plain dotfiles sync | Syncs synced files | Compares **live machine state** (env, aliases, tools, flags) |
| Manual audits | Human-driven checks | Flags drift continuously and proposes safe fixes |
| Cloud-only dashboards | SaaS-hosted views | Runs fully locally — no accounts, no paid services |

## Features

- **Machine snapshots** for env vars, shell aliases, installed tools and flags
- **Deterministic diff** with severity, owner and plain-language *why*
- **Ignore lists / allowlists** for expected differences
- **Drift explanations** tied to tools/flags and likely failure modes
- **One-click rollback plan** with preview and apply
- **Local-first storage** with exportable JSON/Markdown reports
- **VS Code / web UI** over a reusable core library
- **Privacy-safe redaction** for secrets

## Install

```bash
npm install
npm run build
```

Requires Node.js 20+.

## Run

```bash
# Web UI (Vite + React)
npm run dev

# CLI
npm run cli -- snapshot --help

# Production web build
npm run build:web
```

### CLI usage

```bash
# Capture a snapshot of the current machine
driftdesk snapshot --out machine.json --machine-id laptop-1 --label "My laptop"

# Compare two snapshots (or one file containing { "machines": [...] })
driftdesk diff --a machine-a.json --b machine-b.json

# Explanations (why + impact + likely failure mode)
driftdesk explain --a machine-a.json --b machine-b.json

# Rollback plan (preview + apply)
driftdesk rollback --a machine-a.json --b machine-b.json

# Export a report (JSON or Markdown)
driftdesk report --a machine-a.json --b machine-b.json --format markdown --out report.md
```

All commands accept `--format json|text` (except `report`, which uses `json|markdown`) and `--ignores <json-file>` for ignore rules. Snapshot files may contain a single snapshot or `{ "machines": [...] }`.

### Web UI

`npm run dev` opens the local web UI: pick a reference and target machine (or upload a snapshot JSON), browse the drift list with severity badges, read the *why* panel, and preview/apply the rollback plan.

## Tests

```bash
npm test                 # Vitest suite (unit + CLI + reports)
npm run typecheck:web    # typecheck the web UI
```

## VS Code extension

```bash
npm run build:vscode
```

Then open the folder in VS Code, press **F5**, and run **DriftDesk: Show Drift**. Configure `driftdesk.referenceSnapshot` / `driftdesk.targetSnapshot` (paths to snapshot JSON) or it falls back to `test/fixtures/two-machines.json`.

## Turn the core into a plugin

All comparison / explanation / rollback logic lives in the framework-free core package (`src/core/`, built to `dist/core/`). The CLI, web UI and VS Code extension are thin wrappers over it — no UI code in the core, no core code in the wrappers.

1. **Import the built core** (`driftdesk-core`):
   ```ts
   import {
     loadSnapshot, loadSnapshots, parseSnapshotsText, diffSnapshots, applyRules,
     explainEntries, buildRollbackPlan, previewPlan, applyPlan, buildReport,
   } from 'driftdesk-core';
   ```
2. **Load snapshots** from your own source (files, APIs, live machine probes) into the `MachineSnapshot` shape (`machineId`, `label`, `capturedAt`, `env`, `aliases`, `tools`, `flags`). The core is browser-safe: `node:fs` is only used inside the async `loadSnapshot`/`loadSnapshots` helpers (via a lazy dynamic import). In the browser, pass your own loader (`(path) => Promise<string> | string`) or use `parseSnapshotsText(text)` / `parseSnapshot(text)` directly.
3. **Run the pipeline**: `diffSnapshots` → `applyRules` (ignore rules) → `explainEntries` → `buildRollbackPlan` → `previewPlan` / `applyPlan`.
4. **Render** the results however you like — the core returns plain JSON-serializable objects (`DriftEntry`, `DriftExplanation`, `RollbackPlan`, `Report`), so any frontend, CLI or extension can render them.

The core has no DOM, no Node-only APIs in its logic layer, and no UI dependencies, so it can be embedded in VS Code extensions, web apps, CLIs or serverless functions unchanged.

## Project layout

```
src/core/        framework-free core (types, snapshot, diff, rules, explain, rollback, redact, reports)
src/cli.ts       CLI entry (driftdesk)
src/web/         Vite/React web UI
vscode-extension/  VS Code wrapper
test/            Vitest suite + fixtures
```

## Privacy

Secret values are redacted by default (`SECRET_PLACEHOLDER`) in JSON output, reports and the web UI. Mark a value as secret in the snapshot (`secret: true`) or pass `--secrets <csv>` to the CLI snapshot command.

## License

ISC
