import type { TemplateRecord } from "./types";

export const TEMPLATE_FORMAT_VERSION = "mercury-projects-template/v1";
export const MAX_TITLE_LENGTH = 120;
export const MAX_DESCRIPTION_LENGTH = 500;
const MAX_IMPORT_TEMPLATES = 500;

export interface TemplateExport {
  version: typeof TEMPLATE_FORMAT_VERSION;
  exportedAt: string;
  templates: TemplateRecord[];
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isHttpUrl = (value: unknown): value is string => {
  if (typeof value !== "string") return false;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
};

const normalizeDate = (value: unknown): string | null => {
  if (typeof value !== "string" || value.trim() === "") return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
};

const normalizeRecord = (entry: Record<string, unknown>): TemplateRecord | null => {
  const { id, projectId, projectUrl, title, description, ownerId, createdAt } = entry;

  if (typeof id !== "string" || id.trim() === "") return null;
  if (typeof projectId !== "string" || projectId.trim() === "") return null;
  if (!isHttpUrl(projectUrl)) return null;
  if (typeof title !== "string" || title.trim() === "") return null;
  if (title.trim().length > MAX_TITLE_LENGTH) return null;
  if (typeof description !== "string" || description.length > MAX_DESCRIPTION_LENGTH) return null;
  if (typeof ownerId !== "string" || ownerId.trim() === "") return null;

  const normalizedCreatedAt = normalizeDate(createdAt);
  if (!normalizedCreatedAt) return null;

  return {
    id: id.trim(),
    projectId: projectId.trim(),
    projectUrl,
    title: title.trim(),
    description,
    ownerId: ownerId.trim(),
    createdAt: normalizedCreatedAt,
  };
};

/** Accepts the versioned export object, or a bare array for convenience. */
export const parseTemplateExport = (value: unknown): TemplateExport | null => {
  const source = Array.isArray(value)
    ? { templates: value }
    : isRecord(value)
      ? value
      : null;
  if (!source || !Array.isArray(source.templates)) return null;
  if (source.templates.length > MAX_IMPORT_TEMPLATES) return null;
  if (!Array.isArray(value) && source.version !== TEMPLATE_FORMAT_VERSION) return null;

  const templates: TemplateRecord[] = [];
  for (const entry of source.templates) {
    if (!isRecord(entry)) return null;
    const normalized = normalizeRecord(entry);
    if (!normalized) return null;
    templates.push(normalized);
  }

  return {
    version: TEMPLATE_FORMAT_VERSION,
    exportedAt: normalizeDate(source.exportedAt) ?? new Date().toISOString(),
    templates,
  };
};

export const createTemplateExport = (templates: TemplateRecord[]): TemplateExport => ({
  version: TEMPLATE_FORMAT_VERSION,
  exportedAt: new Date().toISOString(),
  templates,
});
