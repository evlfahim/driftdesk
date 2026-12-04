# DriftDesk

Local-first drift desk: compares env vars, shell aliases, installed tools and flags across machines, explains why each difference matters, and ends in a one-click rollback plan.

## Run locally
- `npm install`
- `npm run dev` — web UI (Vite/React)
- `npm run build && npm run cli -- snapshot --help` — CLI
- `npm test` — Vitest suite

## VS Code extension
- `npm run build:vscode` — compiles `vscode-extension/` against `driftdesk-core`
- Open the folder in VS Code, press F5, run **DriftDesk: Show Drift**. Configure `driftdesk.referenceSnapshot` / `driftdesk.targetSnapshot` (paths to snapshot JSON) or it falls back to `test/fixtures/two-machines.json`.

## Plugin
All logic lives in the framework-free core (`src/core/`, built to `dist/core/`). The CLI, web UI and VS Code extension are thin wrappers over it.
