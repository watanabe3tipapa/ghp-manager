import type { APIRoute } from "astro";
import {
  errorResponse,
  isSameOrigin,
  jsonResponse,
  readJsonBody,
} from "../../../lib/http";
import { requireSession } from "../../../lib/session";
import { parseTemplateExport } from "../../../lib/template-format";
import { importTemplates } from "../../../lib/templates";

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  try {
    if (!isSameOrigin(request)) {
      return jsonResponse(
        { error: { kind: "forbidden", message: "許可されていないオリジンです" } },
        403,
      );
    }

    const session = await requireSession(request);
    const body = await readJsonBody<unknown>(request);
    const parsed = parseTemplateExport(body);

    if (!parsed) {
      return jsonResponse(
        {
          error: {
            kind: "bad_request",
            message:
              "mercury-projects-template/v1 形式の JSON を指定してください",
          },
        },
        400,
      );
    }

    const result = await importTemplates(session.viewer.id, parsed.templates);
    return jsonResponse({ version: parsed.version, ...result });
  } catch (error) {
    return errorResponse(error);
  }
};
