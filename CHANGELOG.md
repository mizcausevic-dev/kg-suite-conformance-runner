# Changelog

## v0.1.0 — 2026-05-27

- Initial release: fleet-level conformance scanner over a directory of Kinetic Gain Suite JSON docs.
- Walks the tree, sniffs the protocol of every `*.json` (agent-cards / mcp-tool-card / prompt-provenance / evidence-bundle / OTel GenAI OTLP / MCP tools/list), and checks structural conformance: required top-level blocks per spec.
- 4 finding codes: `missing-required-block` (high), `malformed-json` (high), `unknown-protocol` (medium, unless `--no-fail-on-unknown`), `empty-file` (medium).
- Library API: `run(root, opts)` → `ConformanceReport`; `detectProtocol(input)` for single-doc routing; `toMarkdown(report)` + `toSummary(report)` formatters.
- CLI: `kg-suite-conformance-runner <docs-dir>` with `--format json|markdown|summary`, `--skip path,path`, `--no-fail-on-unknown`, `--fail-on-high`, `--out FILE`.
- Composes with `kg-protocol-detect` (single-doc primitive), every Suite spec, and every Suite test-vector corpus.
- Node 20/22 CI (lint, typecheck, coverage, build, demo, `npm audit`), AGPL-3.0-or-later, Dependabot.
