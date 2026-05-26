import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import { detectProtocol, run } from "../src/run.js";
import { toMarkdown, toSummary } from "../src/format.js";

const here = fileURLToPath(new URL(".", import.meta.url));
const FIXTURES = `${here}/../fixtures/suite-docs`;
const NOW = "2026-05-27T08:00:00Z";

describe("detectProtocol", () => {
  it("identifies agent-cards-spec by version field", () => {
    expect(detectProtocol({ agent_card_version: "0.1" }).protocol).toBe("agent-cards-spec");
  });
  it("identifies mcp-tool-card-spec by version field", () => {
    expect(detectProtocol({ tool_card_version: "0.1" }).protocol).toBe("mcp-tool-card-spec");
  });
  it("identifies prompt-provenance-spec by version field", () => {
    expect(detectProtocol({ provenance_version: "0.1" }).protocol).toBe("prompt-provenance-spec");
  });
  it("identifies evidence-bundle-spec by version field", () => {
    expect(detectProtocol({ evidence_bundle_version: "0.1" }).protocol).toBe("evidence-bundle-spec");
  });
  it("identifies otel-genai-otlp by resourceSpans", () => {
    expect(detectProtocol({ resourceSpans: [] }).protocol).toBe("otel-genai-otlp");
  });
  it("identifies mcp-tools-list by tools[] with named entries", () => {
    expect(detectProtocol({ tools: [{ name: "x" }] }).protocol).toBe("mcp-tools-list");
  });
  it("returns unknown for unrelated JSON", () => {
    expect(detectProtocol({ foo: "bar" }).protocol).toBe("unknown");
  });
  it("returns unknown for non-objects", () => {
    expect(detectProtocol(null).protocol).toBe("unknown");
    expect(detectProtocol("x").protocol).toBe("unknown");
    expect(detectProtocol([1]).protocol).toBe("unknown");
  });
  it("identifies via shape signals when no version is present", () => {
    expect(detectProtocol({ agent: {}, capabilities: {} }).protocol).toBe("agent-cards-spec");
    expect(detectProtocol({ tool: {}, safety: {}, audit: {} }).protocol).toBe("mcp-tool-card-spec");
    expect(detectProtocol({ prompt: {}, lineage: {} }).protocol).toBe("prompt-provenance-spec");
    expect(detectProtocol({ bundle: {}, items: [] }).protocol).toBe("evidence-bundle-spec");
  });
});

describe("run", () => {
  it("groups docs by protocol", () => {
    const r = run(FIXTURES, { now: NOW });
    expect(r.byProtocol["agent-cards-spec"]).toBe(1);
    expect(r.byProtocol["mcp-tool-card-spec"]).toBe(1);
    expect(r.byProtocol["evidence-bundle-spec"]).toBe(1);
    expect(r.byProtocol.unknown).toBe(1);
  });

  it("flags missing-required-block as high (audit missing on tool-card-missing-audit)", () => {
    const r = run(FIXTURES, { now: NOW });
    const missing = r.findings.find((f) => f.code === "missing-required-block");
    expect(missing?.severity).toBe("high");
    expect(missing?.message).toContain("audit");
  });

  it("flags unknown-protocol as medium when --fail-on-unknown (default)", () => {
    const r = run(FIXTURES, { now: NOW });
    const u = r.findings.find((f) => f.code === "unknown-protocol");
    expect(u?.severity).toBe("medium");
  });

  it("respects --no-fail-on-unknown via failOnUnknown=false", () => {
    const r = run(FIXTURES, { now: NOW, failOnUnknown: false });
    expect(r.findings.some((f) => f.code === "unknown-protocol")).toBe(false);
  });

  it("respects --skip", () => {
    const r = run(FIXTURES, { now: NOW, skip: ["unknown"] });
    expect(r.byProtocol.unknown).toBe(0);
  });

  it("ok=false when high finding present", () => {
    expect(run(FIXTURES, { now: NOW }).ok).toBe(false);
  });

  it("populates per-doc structurallyConformant boolean", () => {
    const r = run(FIXTURES, { now: NOW });
    const card = r.docs.find((d) => d.protocol === "mcp-tool-card-spec");
    expect(card?.structurallyConformant).toBe(false);
    const agent = r.docs.find((d) => d.protocol === "agent-cards-spec");
    expect(agent?.structurallyConformant).toBe(true);
  });

  it("captures version on detected docs", () => {
    const r = run(FIXTURES, { now: NOW });
    expect(r.docs.find((d) => d.protocol === "agent-cards-spec")?.version).toBe("0.1");
  });
});

describe("formatters", () => {
  it("toMarkdown renders ❌ + ranked findings + protocol counts", () => {
    const md = toMarkdown(run(FIXTURES, { now: NOW }));
    expect(md).toContain("❌");
    expect(md).toContain("AgentCard");
    expect(md).toContain("MCP Tool Card");
    expect(md).toContain("missing-required-block");
  });

  it("toMarkdown renders ✅ + 'No findings.' on clean tree", () => {
    const md = toMarkdown({
      generatedAt: NOW,
      files: 0,
      byProtocol: {
        "agent-cards-spec": 0,
        "mcp-tool-card-spec": 0,
        "prompt-provenance-spec": 0,
        "evidence-bundle-spec": 0,
        "otel-genai-otlp": 0,
        "mcp-tools-list": 0,
        unknown: 0
      },
      docs: [],
      findings: [],
      ok: true
    });
    expect(md).toContain("✅");
    expect(md).toContain("No findings.");
  });

  it("toSummary emits a one-liner with counts", () => {
    const s = toSummary(run(FIXTURES, { now: NOW }));
    expect(s).toMatch(/files/);
    expect(s).toMatch(/high/);
  });
});
