import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TemplateRecord } from "./types";

const { kv } = vi.hoisted(() => {
  const store = new Map<string, string>();
  return {
    kv: {
      store,
      get: async (key: string, type?: string): Promise<unknown> => {
        const raw = store.get(key);
        if (raw === undefined) return null;
        return type === "json" ? JSON.parse(raw) : raw;
      },
      put: async (key: string, value: string): Promise<void> => {
        store.set(key, value);
      },
      delete: async (key: string): Promise<void> => {
        store.delete(key);
      },
      list: async (options: { prefix: string }): Promise<{
        keys: Array<{ name: string }>;
        list_complete: boolean;
        cursor: string;
      }> => ({
        keys: [...store.keys()]
          .filter((key) => key.startsWith(options.prefix))
          .map((name) => ({ name })),
        list_complete: true,
        cursor: "",
      }),
    },
  };
});

vi.mock("./env", () => ({ appEnv: () => ({ TEMPLATES: kv }) }));

import {
  addTemplate,
  importTemplates,
  listTemplates,
  removeTemplate,
  updateTemplate,
} from "./templates";

const record = (id: string, projectId: string): TemplateRecord => ({
  id,
  projectId,
  projectUrl: `https://github.com/users/octocat/projects/${projectId}`,
  title: `Template ${id}`,
  description: "",
  ownerId: "U_1",
  createdAt: "2026-11-20T00:00:00.000Z",
});

beforeEach(() => kv.store.clear());

describe("template ledger", () => {
  it("migrates the legacy JSON array into individual keys", async () => {
    const first = record("tmpl_1", "PVT_1");
    kv.store.set("templates:U_1", JSON.stringify([first]));

    expect(await listTemplates("U_1")).toEqual([first]);
    expect(kv.store.has("templates:U_1")).toBe(false);
    expect(kv.store.has("templates:U_1:tmpl_1")).toBe(true);
  });

  it("keeps both templates when registrations race", async () => {
    const [first, second] = await Promise.all([
      addTemplate("U_1", {
        projectId: "PVT_1",
        projectUrl: "https://github.com/users/octocat/projects/1",
        title: "A",
        description: "",
      }),
      addTemplate("U_1", {
        projectId: "PVT_2",
        projectUrl: "https://github.com/users/octocat/projects/2",
        title: "B",
        description: "",
      }),
    ]);

    expect(await listTemplates("U_1")).toHaveLength(2);
    expect(new Set([first.projectId, second.projectId])).toEqual(
      new Set(["PVT_1", "PVT_2"]),
    );
  });

  it("updates and removes a single record", async () => {
    const stored = record("tmpl_1", "PVT_1");
    kv.store.set("templates:U_1:tmpl_1", JSON.stringify(stored));

    const updated = await updateTemplate("U_1", "tmpl_1", { title: "Renamed" });
    expect(updated?.title).toBe("Renamed");
    expect((await listTemplates("U_1"))[0]?.title).toBe("Renamed");

    expect(await removeTemplate("U_1", "tmpl_1")).toBe(true);
    expect(await listTemplates("U_1")).toEqual([]);
    expect(await removeTemplate("U_1", "tmpl_1")).toBe(false);
  });

  it("imports with the current owner and skips duplicates", async () => {
    const existing = record("tmpl_1", "PVT_1");
    kv.store.set("templates:U_1:tmpl_1", JSON.stringify(existing));

    const result = await importTemplates("U_1", [
      { ...record("tmpl_2", "PVT_2"), ownerId: "OTHER" },
      existing,
    ]);

    expect(result.imported).toBe(1);
    expect(result.skipped).toBe(1);
    expect(result.templates).toHaveLength(2);
    expect((await listTemplates("U_1")).find((item) => item.id === "tmpl_2")?.ownerId).toBe("U_1");
  });
});
