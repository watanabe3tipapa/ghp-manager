import { describe, expect, it } from "vitest";
import {
  createTemplateExport,
  MAX_TITLE_LENGTH,
  parseTemplateExport,
  TEMPLATE_FORMAT_VERSION,
} from "./template-format";
import type { TemplateRecord } from "./types";

const record: TemplateRecord = {
  id: "tmpl_1",
  projectId: "PVT_1",
  projectUrl: "https://github.com/users/octocat/projects/1",
  title: "Sprint Planning",
  description: "週次スプリント用",
  ownerId: "U_1",
  createdAt: "2026-11-20T00:00:00.000Z",
};

describe("template export format", () => {
  it("creates a versioned payload", () => {
    const payload = createTemplateExport([record]);

    expect(payload.version).toBe(TEMPLATE_FORMAT_VERSION);
    expect(payload.templates).toEqual([record]);
    expect(Number.isNaN(new Date(payload.exportedAt).getTime())).toBe(false);
  });

  it("parses both the versioned payload and a bare array", () => {
    const payload = createTemplateExport([record]);

    expect(parseTemplateExport(payload)?.templates).toEqual([record]);
    expect(parseTemplateExport([record])?.templates).toEqual([record]);
  });

  it("rejects an unknown version", () => {
    expect(parseTemplateExport({ version: "unknown/v1", templates: [record] })).toBeNull();
  });

  it("rejects malformed records", () => {
    expect(parseTemplateExport({ version: TEMPLATE_FORMAT_VERSION, templates: [{}] })).toBeNull();
    expect(
      parseTemplateExport({
        version: TEMPLATE_FORMAT_VERSION,
        templates: [{ ...record, projectUrl: "javascript:alert(1)" }],
      }),
    ).toBeNull();
    expect(
      parseTemplateExport({
        version: TEMPLATE_FORMAT_VERSION,
        templates: [{ ...record, title: "x".repeat(MAX_TITLE_LENGTH + 1) }],
      }),
    ).toBeNull();
    expect(
      parseTemplateExport({
        version: TEMPLATE_FORMAT_VERSION,
        templates: [{ ...record, createdAt: "not-a-date" }],
      }),
    ).toBeNull();
  });

  it("rejects oversized imports", () => {
    const templates = Array.from({ length: 501 }, (_, index) => ({
      ...record,
      id: `tmpl_${index}`,
    }));

    expect(parseTemplateExport({ version: TEMPLATE_FORMAT_VERSION, templates })).toBeNull();
  });
});
