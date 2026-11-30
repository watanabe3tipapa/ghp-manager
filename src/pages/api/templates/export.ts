import type { APIRoute } from "astro";
import { errorResponse, jsonResponse } from "../../../lib/http";
import { requireSession } from "../../../lib/session";
import { createTemplateExport } from "../../../lib/template-format";
import { listTemplates } from "../../../lib/templates";

export const prerender = false;

export const GET: APIRoute = async ({ request }) => {
  try {
    const session = await requireSession(request);
    const payload = createTemplateExport(await listTemplates(session.viewer.id));
    return jsonResponse(payload);
  } catch (error) {
    return errorResponse(error);
  }
};
