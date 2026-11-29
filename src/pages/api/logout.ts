import type { APIRoute } from "astro";
import { isSameOrigin } from "../../lib/http";
import { destroySession } from "../../lib/session";

export const prerender = false;

export const POST: APIRoute = async ({ request, cookies, redirect }) => {
  if (!isSameOrigin(request)) {
    return new Response("Invalid origin", { status: 403 });
  }

  await destroySession(request, cookies);
  return redirect("/", 303);
};
