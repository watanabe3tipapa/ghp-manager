import type { APIRoute } from "astro";
import { githubGraphQL } from "../../lib/github";
import { errorResponse, isSameOrigin, jsonResponse, readJsonBody } from "../../lib/http";
import { requireSession } from "../../lib/session";

export const prerender = false;

interface GraphQLRequestBody {
  query?: unknown;
  variables?: unknown;
}

const MAX_QUERY_LENGTH = 20_000;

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
      return jsonResponse(
        { error: { kind: "bad_request", message: "query が必要です" } },
        400,
      );
    }
    if (body.query.length > MAX_QUERY_LENGTH) {
      return jsonResponse(
        { error: { kind: "bad_request", message: "query が長すぎます" } },
        400,
      );
    }

    const variables =
      body.variables && typeof body.variables === "object" && !Array.isArray(body.variables)
        ? (body.variables as Record<string, unknown>)
        : {};

    const data = await githubGraphQL<unknown>(session.token, body.query, variables);
    return jsonResponse({ data });
  } catch (error) {
    return errorResponse(error);
  }
};
