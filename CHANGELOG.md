# Changelog

## 0.1.0

Initial release.

- Machine snapshots for env vars, shell aliases, installed tools and flags
- Deterministic diff engine with severity, owner and plain-language *why*
- Ignore lists / allowlists for expected differences
- Drift explanations tied to tools/flags and likely failure modes
- One-click rollback planner with preview and apply
- Local-first storage with exportable JSON/Markdown reports
- Privacy-safe redaction for secrets
- CLI (`driftdesk snapshot|diff|explain|rollback|report`)
- Vite/React local web UI (machine picker, drift list, why panel, rollback preview)
- VS Code extension wrapper over the same core
- Browser-safe core (lazy `node:fs`, injectable loaders, text-based parse APIs)
