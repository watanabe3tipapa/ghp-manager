import { GitHubApiError } from "./github";

const JSON_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store",
};

export const jsonResponse = (data: unknown, status = 200): Response =>
  new Response(JSON.stringify(data), { status, headers: JSON_HEADERS });

export const errorResponse = (error: unknown): Response => {
  if (error instanceof GitHubApiError) {
    return jsonResponse({ error: error.toPayload() }, 400);
  }

  if (error instanceof Error) {
    if (error.message === "UNAUTHENTICATED") {
      return jsonResponse(
        {
          error: {
            kind: "unauthenticated",
            message: "GitHub にログインしてください",
          },
        },
        401,
      );
    }

    if (error.message === "DUPLICATE_TEMPLATE") {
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
  }

  console.error("Unhandled API error", error);
  return jsonResponse(
    {
      error: {
        kind: "internal",
        message: "サーバーで予期しないエラーが発生しました",
      },
    },
    500,
  );
};

/**
 * SameSite=Lax already blocks cross-site POST requests, and this check adds a
 * second layer for browsers that send an Origin header.
 */
export const isSameOrigin = (request: Request): boolean => {
  const origin = request.headers.get("origin");
  if (!origin) return true;

  try {
    return new URL(origin).origin === new URL(request.url).origin;
  } catch {
    return false;
  }
};

export const readJsonBody = async <T>(request: Request): Promise<T> => {
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("application/json")) {
    throw new GitHubApiError("bad_request", "JSON で送信してください");
  }

  const text = await request.text();
  if (text.length > 64 * 1024) {
    throw new GitHubApiError("bad_request", "リクエストが大きすぎます");
  }

  try {
    return JSON.parse(text) as T;
  } catch {
    throw new GitHubApiError("bad_request", "JSON を解析できませんでした");
  }
};

export const sanitizeNextPath = (value: string | null): string => {
  if (!value) return "/";
  if (!value.startsWith("/") || value.startsWith("//")) return "/";
  return value;
};
