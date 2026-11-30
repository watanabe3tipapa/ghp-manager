import type { APIRoute } from "astro";
import {
  COPY_PROJECT_MUTATION,
  validateCopyVariables,
} from "../../lib/graphql-operations";
import { githubGraphQL } from "../../lib/github";
import { errorResponse, isSameOrigin, jsonResponse, readJsonBody } from "../../lib/http";
import { requireSession } from "../../lib/session";

export const prerender = false;

interface GraphQLRequestBody {
  query?: unknown;
  variables?: unknown;
}

const MAX_QUERY_LENGTH = 20_000;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const badRequest = (message: string): Response =>
  jsonResponse({ error: { kind: "bad_request", message } }, 400);

export const POST: APIRoute = async ({ request }) => {
  try {
    if (!isSameOrigin(request)) {
      return jsonResponse(
        { error: { kind: "forbidden", message: "許可されていないオリジンです" } },
        403,
      );
    }

    const session = await requireSession(request);
    const body = await readJsonBody<GraphQLRequestBody>(request);

    if (typeof body.query !== "string" || body.query.trim().length === 0) {
      return badRequest("query が必要です");
    }
    if (body.query.length > MAX_QUERY_LENGTH) {
      return badRequest("query が長すぎます");
    }

    const query = body.query.trim();
    if (query !== COPY_PROJECT_MUTATION.trim()) {
      return jsonResponse(
        {
          error: {
            kind: "forbidden",
            message: "この操作はプロキシできません",
          },
        },
        403,
      );
    }

    const variables = isRecord(body.variables) ? body.variables : {};
    const safeVariables = validateCopyVariables(variables);
    if (!safeVariables) {
      return badRequest("copyProjectV2 の引数が正しくありません");
    }

    const data = await githubGraphQL<unknown>(session.token, query, safeVariables);
    return jsonResponse({ data });
  } catch (error) {
    return errorResponse(error);
  }
};
