import type { APIRoute } from "astro";
import { appEnv, isOAuthConfigured } from "../../lib/env";
import { sanitizeNextPath } from "../../lib/http";
import { OAUTH_STATE_COOKIE, sessionCookieOptions } from "../../lib/session";

export const prerender = false;

const STATE_TTL_SECONDS = 10 * 60;

export const GET: APIRoute = async ({ request, cookies, redirect }) => {
  if (!isOAuthConfigured()) {
    return new Response(
      "GitHub OAuth が設定されていません。GITHUB_CLIENT_ID と GITHUB_CLIENT_SECRET を設定してください。",
      { status: 500, headers: { "Content-Type": "text/plain; charset=utf-8" } },
    );
  }

  const url = new URL(request.url);
  const next = sanitizeNextPath(url.searchParams.get("next"));
  const state = crypto.randomUUID();

  await appEnv().TEMPLATES.put(`oauth:${state}`, JSON.stringify({ next }), {
    expirationTtl: STATE_TTL_SECONDS,
  });

  cookies.set(OAUTH_STATE_COOKIE, state, {
    ...sessionCookieOptions,
    maxAge: STATE_TTL_SECONDS,
  });

  const authorizeUrl = new URL("https://github.com/login/oauth/authorize");
  authorizeUrl.searchParams.set("client_id", appEnv().GITHUB_CLIENT_ID);
  authorizeUrl.searchParams.set("redirect_uri", `${url.origin}/api/callback`);
  authorizeUrl.searchParams.set("scope", "read:user project");
  authorizeUrl.searchParams.set("state", state);

  return redirect(authorizeUrl.toString(), 302);
};
