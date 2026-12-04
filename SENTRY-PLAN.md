# DriftDesk

> A local-first drift desk that compares env vars, shell aliases, installed tools and flags across machines, explains why each difference matters, and ends in a one-click rollback plan.

Task: DriftDesk: local-first drift desk for laptops/dev machines: compares env vars, shell aliases, installed tools and flags across machines, flags drift and proposes rollback; better than .env dumps by explaining why and ending in one-click fix #devtools #vscode #web _(idea from Jarvis)_

## Why it is better than what exists
- .env dumps: shows why a difference matters instead of only listing values
- plain dotfiles sync: compares live machine state, not just synced files
- manual audits: flags drift continuously and proposes safe fixes
- cloud-only dashboards: runs fully locally with no paid services

## Features
- Machine snapshots for env vars, shell aliases, installed tools and flags
- Deterministic diff with severity, owner, and plain-language why
- Ignore lists and allowlists for expected differences
- Drift explanations tied to tools/flags and likely failure modes
- One-click rollback proposal with preview and apply
- Local-first storage with exportable reports
- VS Code/web UI over a reusable core library
- Privacy-safe redaction for secrets

## Stack
TypeScript/Node core library + Vite/React local web UI + Vitest; optional VS Code extension wrapper

## Becoming a plugin
Keep all comparison/explanation/rollback logic in a framework-free core package (driftdesk-core) with CLI and JSON APIs; wrap it as a VS Code extension or web app without changing the core.

## Steps
- [x] 1. Initialize TypeScript project and Vitest: npm init -y && npm i -D typescript vitest && npm test
- [x] 2. Add core types and a sample snapshot fixture: src/core/types.ts and test/fixtures/two-machines.json
- [x] 3. Implement snapshot reader for env vars, aliases, tools and flags: src/core/snapshot.ts
- [x] 4. Implement deterministic diff engine: src/core/diff.ts with unit tests
- [x] 5. Add severity and ignore-list rules: src/core/rules.ts
- [x] 6. Add explanation generator that maps diffs to why and likely impact: src/core/explain.ts
- [x] 7. Add rollback planner that proposes one-click fixes with preview: src/core/rollback.ts
- [x] 8. Add CLI: driftdesk snapshot, driftdesk diff, driftdesk explain, driftdesk rollback
- [x] 9. Add redaction for secrets and exportable JSON/Markdown reports
- [x] 10. Build local web UI: machine picker, drift list, why panel, one-click rollback preview
- [x] 11. Add VS Code extension wrapper that calls driftdesk-core and renders the same drift view
- [x] 12. Write README with how to run locally, how to run tests, and how to turn the core into a plugin
- [x] 13. Make --a/--b accept multi-machine files via loadSnapshots() and handle same-file diffs
- [x] 14. Redact secrets in `driftdesk snapshot` output and treat empty/malformed --ignores files gracefully
- [x] 15. Move node:fs usage behind lazy/dynamic imports or inject snapshot loading so the core bundles cleanly for the browser
- [ ] 16. Declare driftdesk.referenceSnapshot/targetSnapshot in vscode-extension package.json and clean up stray compiled test artifacts
