import type { APIRoute } from "astro";
import { fetchProjectOwner } from "../../lib/github";
import { errorResponse, isSameOrigin, jsonResponse, readJsonBody } from "../../lib/http";
import { requireSession } from "../../lib/session";
import {
  addTemplate,
  findTemplateByProject,
  listTemplates,
  removeTemplate,
} from "../../lib/templates";
import type { TemplateRecord } from "../../lib/types";

export const prerender = false;

interface CreateTemplateBody {
  projectId?: unknown;
  title?: unknown;
  description?: unknown;
}

const MAX_TITLE_LENGTH = 120;
const MAX_DESCRIPTION_LENGTH = 500;

const badRequest = (message: string): Response =>
  jsonResponse({ error: { kind: "bad_request", message } }, 400);

export const GET: APIRoute = async ({ request }) => {
  try {
    const session = await requireSession(request);
    const templates = await listTemplates(session.viewer.id);
    return jsonResponse({ templates });
  } catch (error) {
    return errorResponse(error);
  }
};

export const POST: APIRoute = async ({ request }) => {
  try {
    if (!isSameOrigin(request)) {
      return jsonResponse(
        { error: { kind: "forbidden", message: "許可されていないオリジンです" } },
        403,
      );
    }

    const session = await requireSession(request);
    const body = await readJsonBody<CreateTemplateBody>(request);

    if (typeof body.projectId !== "string" || body.projectId.trim() === "") {
      return badRequest("projectId が必要です");
    }

    const projectId = body.projectId.trim();
    const title =
      typeof body.title === "string" && body.title.trim() !== ""
        ? body.title.trim()
        : "";
    const description =
      typeof body.description === "string" ? body.description.trim() : "";

    if (title.length > MAX_TITLE_LENGTH) {
      return badRequest(`タイトルは ${MAX_TITLE_LENGTH} 文字以内にしてください`);
    }
    if (description.length > MAX_DESCRIPTION_LENGTH) {
      return badRequest(`説明は ${MAX_DESCRIPTION_LENGTH} 文字以内にしてください`);
    }

    const existing = await findTemplateByProject(session.viewer.id, projectId);
    if (existing) {
      return jsonResponse(
        {
          error: {
            kind: "duplicate",
            message: "このプロジェクトはすでにテンプレートとして登録されています",
          },
        },
        409,
      );
    }

    const project = await fetchProjectOwner(session.token, projectId);
    const ownerId =
      project.owner && "id" in project.owner ? project.owner.id : undefined;

    if (ownerId !== session.viewer.id) {
      return jsonResponse(
        {
          error: {
            kind: "forbidden",
            message: "自分が所有するプロジェクトだけを登録できます",
          },
        },
        403,
      );
    }

    const template: TemplateRecord = await addTemplate(session.viewer.id, {
      projectId: project.id,
      projectUrl: project.url,
      title: title || project.title,
      description,
    });

    return jsonResponse({ template }, 201);
  } catch (error) {
    return errorResponse(error);
  }
};

export const DELETE: APIRoute = async ({ request, url }) => {
  try {
    if (!isSameOrigin(request)) {
      return jsonResponse(
        { error: { kind: "forbidden", message: "許可されていないオリジンです" } },
        403,
      );
    }

    const session = await requireSession(request);
    const id = url.searchParams.get("id");
    if (!id) return badRequest("id が必要です");

    const removed = await removeTemplate(session.viewer.id, id);
    if (!removed) {
      return jsonResponse(
        { error: { kind: "not_found", message: "テンプレートが見つかりません" } },
        404,
      );
    }

    return jsonResponse({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
};
