import { appEnv } from "./env";
import type { TemplateRecord } from "./types";

const templatesKey = (userId: string) => `templates:${userId}`;

/**
 * Templates are stored per GitHub user as a JSON array in a single KV entry.
 *
 * KV is eventually consistent, and read-modify-write is not atomic. That is an
 * accepted trade-off for this single-user tool: concurrent writes from the same
 * account are rare, and the worst case is losing one registration.
 */
export const listTemplates = async (userId: string): Promise<TemplateRecord[]> => {
  const stored = await appEnv().TEMPLATES.get(templatesKey(userId), "json");
  if (!Array.isArray(stored)) return [];

  return (stored as TemplateRecord[]).filter(
    (template) =>
      typeof template?.id === "string" &&
      typeof template?.projectId === "string" &&
      typeof template?.title === "string",
  );
};

const saveTemplates = async (
  userId: string,
  templates: TemplateRecord[],
): Promise<void> => {
  await appEnv().TEMPLATES.put(templatesKey(userId), JSON.stringify(templates));
};

export const findTemplateByProject = async (
  userId: string,
  projectId: string,
): Promise<TemplateRecord | undefined> => {
  const templates = await listTemplates(userId);
  return templates.find((template) => template.projectId === projectId);
};

export const addTemplate = async (
  userId: string,
  template: Omit<TemplateRecord, "id" | "ownerId" | "createdAt">,
): Promise<TemplateRecord> => {
  const templates = await listTemplates(userId);

  const duplicate = templates.find(
    (candidate) => candidate.projectId === template.projectId,
  );
  if (duplicate) {
    throw new Error("DUPLICATE_TEMPLATE");
  }

  const record: TemplateRecord = {
    ...template,
    id: `tmpl_${crypto.randomUUID()}`,
    ownerId: userId,
    createdAt: new Date().toISOString(),
  };

  await saveTemplates(userId, [...templates, record]);
  return record;
};

export const removeTemplate = async (
  userId: string,
  id: string,
): Promise<boolean> => {
  const templates = await listTemplates(userId);
  const next = templates.filter((template) => template.id !== id);

  if (next.length === templates.length) return false;

  await saveTemplates(userId, next);
  return true;
};
