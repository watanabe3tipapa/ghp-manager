import { describe, expect, it } from "vitest";
import {
  DEMO_TEMPLATES,
  DEMO_VIEWER,
  createDemoCopy,
  mergeDemoTemplates,
} from "./demo";
import { createTemplateExport, parseTemplateExport } from "./template-format";

describe("demo fixtures", () => {
  it("ships valid templates with unique ids", () => {
    expect(DEMO_TEMPLATES.length).toBeGreaterThan(0);
    expect(new Set(DEMO_TEMPLATES.map((template) => template.id)).size).toBe(
      DEMO_TEMPLATES.length,
    );
    expect(
      new Set(DEMO_TEMPLATES.map((template) => template.projectId)).size,
    ).toBe(DEMO_TEMPLATES.length);

    const roundTrip = parseTemplateExport(
      createTemplateExport(DEMO_TEMPLATES),
    );
    expect(roundTrip?.templates).toEqual(DEMO_TEMPLATES);
  });

  it("skips duplicate ids and project ids, and re-owns imported records", () => {
    const incoming = [
      DEMO_TEMPLATES[0],
      {
        ...DEMO_TEMPLATES[1],
        id: "tmpl_demo_new",
        projectId: "PVT_demo_new",
        title: "New template",
      },
    ];

    const result = mergeDemoTemplates(DEMO_TEMPLATES, incoming);

    expect(result.imported).toBe(1);
    expect(result.skipped).toBe(1);
    expect(result.templates).toHaveLength(DEMO_TEMPLATES.length + 1);
    expect(result.templates.at(-1)).toMatchObject({
      id: "tmpl_demo_new",
      ownerId: DEMO_VIEWER.id,
    });
  });

  it("simulates a copy without calling GitHub", () => {
    const copy = createDemoCopy(DEMO_TEMPLATES[0], "新しいプロジェクト");

    expect(copy.title).toBe("新しいプロジェクト");
    expect(copy.id.startsWith("PVT_demo_copy_")).toBe(true);
    expect(copy.url).toContain("github.com");
  });
});
