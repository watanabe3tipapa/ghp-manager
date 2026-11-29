import type { AstroCookies } from "astro";
import { appEnv } from "./env";
import type { SessionUser, Viewer } from "./types";

export const SESSION_COOKIE = "ghp_session";
export const OAUTH_STATE_COOKIE = "ghp_oauth_state";
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 14;

export interface Session {
  id: string;
  token: string;
  viewer: SessionUser;
  createdAt: string;
}

const sessionKey = (id: string) => `session:${id}`;

export const sessionCookieOptions = {
  httpOnly: true,
  secure: true,
  sameSite: "lax" as const,
  path: "/",
};

const readCookie = (cookieHeader: string | null, name: string): string | null => {
  if (!cookieHeader) return null;

  for (const part of cookieHeader.split(";")) {
    const separator = part.indexOf("=");
    if (separator < 0) continue;

    const key = part.slice(0, separator).trim();
    if (key !== name) continue;

    try {
      return decodeURIComponent(part.slice(separator + 1).trim());
    } catch {
      return null;
    }
  }

  return null;
};

export const getSessionId = (request: Request): string | null =>
  readCookie(request.headers.get("cookie"), SESSION_COOKIE);

export const getSession = async (request: Request): Promise<Session | null> => {
  const id = getSessionId(request);
  if (!id) return null;

  const stored = await appEnv().TEMPLATES.get(sessionKey(id), "json");
  if (!stored || typeof stored !== "object") return null;

  const session = stored as Session;
  if (!session.token || !session.viewer?.id) return null;

  return session;
};

export const requireSession = async (request: Request): Promise<Session> => {
  const session = await getSession(request);
  if (!session) {
    throw new Error("UNAUTHENTICATED");
  }
  return session;
};

export const createSession = async (
  token: string,
  viewer: Viewer,
): Promise<string> => {
  const id = crypto.randomUUID();
  const session: Session = {
    id,
    token,
    viewer,
    createdAt: new Date().toISOString(),
  };

  await appEnv().TEMPLATES.put(sessionKey(id), JSON.stringify(session), {
    expirationTtl: SESSION_TTL_SECONDS,
  });

  return id;
};

export const setSessionCookie = (cookies: AstroCookies, id: string): void => {
  cookies.set(SESSION_COOKIE, id, {
    ...sessionCookieOptions,
    maxAge: SESSION_TTL_SECONDS,
  });
};

export const clearSessionCookie = (cookies: AstroCookies): void => {
  cookies.delete(SESSION_COOKIE, sessionCookieOptions);
};

export const destroySession = async (
  request: Request,
  cookies: AstroCookies,
): Promise<void> => {
  const id = getSessionId(request);
  if (id) {
    await appEnv().TEMPLATES.delete(sessionKey(id));
  }
  clearSessionCookie(cookies);
};
