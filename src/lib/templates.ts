import { appEnv } from "./env";
import type { TemplateRecord } from "./types";

/**
 * Templates are stored as one KV value per template. The previous format used a
 * single JSON array per user, which lost writes when two registrations raced.
 * `migrateLegacy` converts old entries on first read and removes the old key.
 */
const legacyKey = (userId: string) => `templates:${userId}`;
const keyPrefix = (userId: string) => `templates:${userId}:`;
const recordKey = (userId: string, id: string) =>
  `${keyPrefix(userId)}${encodeURIComponent(id)}`;

const isRecord = (value: unknown): value is TemplateRecord => {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const record = value as Partial<TemplateRecord>;
  return (
    typeof record.id === "string" &&
    typeof record.projectId === "string" &&
    typeof record.projectUrl === "string" &&
    typeof record.title === "string" &&
    typeof record.description === "string" &&
    typeof record.ownerId === "string" &&
    typeof record.createdAt === "string"
  );
};

const migrateLegacy = async (userId: string): Promise<void> => {
  const kv = appEnv().TEMPLATES;
  const stored = await kv.get(legacyKey(userId), "json");
  if (!Array.isArray(stored)) return;

  for (const entry of stored) {
    if (!isRecord(entry)) continue;
    const key = recordKey(userId, entry.id);
    if ((await kv.get(key)) === null) {
      await kv.put(key, JSON.stringify(entry));
    }
  }
  await kv.delete(legacyKey(userId));
};

const listKeys = async (userId: string): Promise<string[]> => {
  const kv = appEnv().TEMPLATES;
  const keys: string[] = [];
  let cursor: string | undefined;

  do {
    const result = await kv.list({ prefix: keyPrefix(userId), cursor });
    keys.push(...result.keys.map((key) => key.name));
    cursor = result.list_complete ? undefined : result.cursor;
  } while (cursor);

  return keys;
};

export const listTemplates = async (userId: string): Promise<TemplateRecord[]> => {
  await migrateLegacy(userId);
  const kv = appEnv().TEMPLATES;
  const keys = await listKeys(userId);
  const values = await Promise.all(keys.map((key) => kv.get(key, "json")));
  return values.filter(isRecord);
};

const saveTemplate = async (
  userId: string,
  template: TemplateRecord,
): Promise<void> => {
  await appEnv().TEMPLATES.put(
    recordKey(userId, template.id),
    JSON.stringify(template),
  );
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

  await saveTemplate(userId, record);
  return record;
};

export const removeTemplate = async (
  userId: string,
  id: string,
): Promise<boolean> => {
  await migrateLegacy(userId);
  const kv = appEnv().TEMPLATES;
  const key = recordKey(userId, id);
  if ((await kv.get(key)) === null) return false;

  await kv.delete(key);
  return true;
};

export const updateTemplate = async (
  userId: string,
  id: string,
  patch: { title?: string; description?: string },
): Promise<TemplateRecord | undefined> => {
  await migrateLegacy(userId);
  const kv = appEnv().TEMPLATES;
  const stored = await kv.get(recordKey(userId, id), "json");
  if (!isRecord(stored)) return undefined;

  const updated = { ...stored, ...patch };
  await saveTemplate(userId, updated);
  return updated;
};

export interface ImportResult {
  imported: number;
  skipped: number;
  templates: TemplateRecord[];
}

/** Merges by template id and project id; imported records are re-owned by the current user. */
export const importTemplates = async (
  userId: string,
  incoming: TemplateRecord[],
): Promise<ImportResult> => {
  const current = await listTemplates(userId);
  const knownIds = new Set(current.map((template) => template.id));
  const knownProjectIds = new Set(current.map((template) => template.projectId));
  const added: TemplateRecord[] = [];
  let skipped = 0;

  for (const record of incoming) {
    if (knownIds.has(record.id) || knownProjectIds.has(record.projectId)) {
      skipped += 1;
      continue;
    }

    const owned = { ...record, ownerId: userId };
    knownIds.add(owned.id);
    knownProjectIds.add(owned.projectId);
    added.push(owned);
  }

  await Promise.all(added.map((record) => saveTemplate(userId, record)));
  return { imported: added.length, skipped, templates: [...current, ...added] };
};
