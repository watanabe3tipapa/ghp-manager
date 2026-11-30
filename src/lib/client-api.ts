import type { GitHubErrorPayload } from "./types";

export class ApiError extends Error {
  readonly kind: string;
  readonly resetAt?: string;

  constructor(payload: GitHubErrorPayload) {
    super(payload.message);
    this.name = "ApiError";
    this.kind = payload.kind;
    this.resetAt = payload.resetAt;
  }
}

export const apiFetch = async <T>(
  input: string,
  init: RequestInit = {},
): Promise<T> => {
  const response = await fetch(input, {
    credentials: "same-origin",
    ...init,
  });

  const payload = (await response.json().catch(() => null)) as
    | { error?: GitHubErrorPayload }
    | T
    | null;

  if (!response.ok) {
    const error =
      payload && typeof payload === "object" && "error" in payload
        ? payload.error
        : undefined;

    throw new ApiError(
      error ?? {
        kind: "http",
        message: `リクエストに失敗しました (HTTP ${response.status})`,
      },
    );
  }

  return payload as T;
};

const jsonBody = (body: unknown): RequestInit => ({
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

export const postJson = async <T>(input: string, body: unknown): Promise<T> =>
  apiFetch<T>(input, { method: "POST", ...jsonBody(body) });

export const patchJson = async <T>(input: string, body: unknown): Promise<T> =>
  apiFetch<T>(input, { method: "PATCH", ...jsonBody(body) });
