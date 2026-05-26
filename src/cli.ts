#!/usr/bin/env node
import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

import { run } from "./run.js";
import { toMarkdown, toSummary } from "./format.js";

type Format = "json" | "markdown" | "summary";

interface Args {
  dir?: string;
  format: Format;
  skip: string[];
  noFailOnUnknown: boolean;
  failOnHigh: boolean;
  out?: string;
  help: boolean;
}

const FORMATS: Format[] = ["json", "markdown", "summary"];

function parseArgs(argv: string[]): Args {
  const args: Args = { format: "json", skip: [], noFailOnUnknown: false, failOnHigh: false, help: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "-h" || a === "--help") args.help = true;
    else if (a === "--format") {
      const v = argv[++i] as Format;
      if (!FORMATS.includes(v)) throw new Error(`--format must be one of: ${FORMATS.join(", ")}`);
      args.format = v;
    } else if (a === "--skip") {
      const v = argv[++i];
      if (v) args.skip.push(...v.split(",").map((s) => s.trim()).filter(Boolean));
    } else if (a === "--no-fail-on-unknown") args.noFailOnUnknown = true;
    else if (a === "--fail-on-high") args.failOnHigh = true;
    else if (a === "--out") args.out = argv[++i];
    else if (!a.startsWith("-")) args.dir = a;
    else throw new Error(`Unknown option: ${a}`);
  }
  return args;
}

const HELP = `kg-suite-conformance-runner — fleet-level conformance scan over a directory of Kinetic Gain Suite JSON docs

Usage:
  kg-suite-conformance-runner <docs-dir>
      [--format json|markdown|summary]
      [--skip path-substring,path-substring]
      [--no-fail-on-unknown]
      [--fail-on-high]
      [--out FILE]

Walks <docs-dir> recursively, sniffs the protocol of every *.json file
(agent-cards / mcp-tool-card / prompt-provenance / evidence-bundle /
otel-genai-otlp / mcp-tools-list), and checks structural conformance:
required top-level blocks present, version-discriminator detection.

Findings:
  - missing-required-block (high)
  - malformed-json (high)
  - unknown-protocol (medium, unless --no-fail-on-unknown)
  - empty-file (medium)

Exit codes:
  0 — no high findings (or --fail-on-high not set)
  1 — high finding AND --fail-on-high set
  2 — usage / I/O error`;

export function runCli(argv: string[]): number {
  let args: Args;
  try {
    args = parseArgs(argv);
  } catch (e) {
    process.stderr.write(`${(e as Error).message}\n`);
    return 2;
  }
  if (args.help || !args.dir) {
    process.stdout.write(`${HELP}\n`);
    return args.help ? 0 : 2;
  }

  let report;
  try {
    report = run(args.dir, { skip: args.skip, failOnUnknown: !args.noFailOnUnknown });
  } catch (e) {
    process.stderr.write(`error scanning ${args.dir}: ${(e as Error).message}\n`);
    return 2;
  }

  let out: string;
  if (args.format === "json") out = JSON.stringify(report, null, 2);
  else if (args.format === "markdown") out = toMarkdown(report);
  else out = toSummary(report);

  if (args.out) writeFileSync(args.out, `${out}\n`, "utf8");
  else process.stdout.write(`${out}\n`);

  if (args.failOnHigh && !report.ok) return 1;
  return 0;
}

const invokedDirectly =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (invokedDirectly) {
  try {
    process.exit(runCli(process.argv.slice(2)));
  } catch (e) {
    process.stderr.write(`fatal: ${(e as Error).message}\n`);
    process.exit(2);
  }
}
