import type { APIRoute } from "astro";
import { appEnv, isOAuthConfigured } from "../../lib/env";
import { exchangeCodeForToken, fetchViewer } from "../../lib/github";
import {
  OAUTH_STATE_COOKIE,
  createSession,
  sessionCookieOptions,
  setSessionCookie,
} from "../../lib/session";

export const prerender = false;

const errorPage = (message: string, status = 400): Response =>
  new Response(
    `<!doctype html><html lang="ja"><meta charset="utf-8"><title>ログインできませんでした</title>
     <body style="font-family: system-ui, sans-serif; max-width: 40rem; margin: 4rem auto; padding: 0 1.5rem; line-height: 1.7;">
     <h1 style="font-size: 1.25rem;">ログインできませんでした</h1>
     <p>${escapeHtml(message)}</p>
     <p><a href="/">トップへ戻る</a></p></body></html>`,
    { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } },
  );

const escapeHtml = (value: string): string =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");

export const GET: APIRoute = async ({ request, cookies, redirect }) => {
  const url = new URL(request.url);

  const oauthError = url.searchParams.get("error");
  if (oauthError) {
    const description =
      url.searchParams.get("error_description") ??
      (oauthError === "access_denied"
        ? "GitHub での認可がキャンセルされました"
        : oauthError);
    return errorPage(description);
  }

  if (!isOAuthConfigured()) {
    return errorPage("GitHub OAuth が設定されていません", 500);
  }

  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const cookieState = cookies.get(OAUTH_STATE_COOKIE)?.value;

  if (!code || !state) {
    return errorPage("認証コードまたは state が不足しています");
  }
  if (!cookieState || cookieState !== state) {
    return errorPage("state が一致しません。もう一度ログインしてください");
  }

  const stored = await appEnv().TEMPLATES.get(`oauth:${state}`, "json");
  await appEnv().TEMPLATES.delete(`oauth:${state}`);
  cookies.delete(OAUTH_STATE_COOKIE, sessionCookieOptions);

  if (!stored || typeof stored !== "object") {
    return errorPage("ログインセッションの有効期限が切れました。もう一度ログインしてください");
  }

  const next =
    typeof (stored as { next?: unknown }).next === "string"
      ? (stored as { next: string }).next
      : "/";

  try {
    const token = await exchangeCodeForToken(
      appEnv().GITHUB_CLIENT_ID,
      appEnv().GITHUB_CLIENT_SECRET,
      code,
      `${url.origin}/api/callback`,
    );
    const viewer = await fetchViewer(token);
    const sessionId = await createSession(token, viewer);

    setSessionCookie(cookies, sessionId);
    return redirect(next, 302);
  } catch (error) {
    console.error("OAuth callback failed", error);
    return errorPage(
      "GitHub との認証処理に失敗しました。時間をおいて、もう一度お試しください。",
      502,
    );
  }
};
