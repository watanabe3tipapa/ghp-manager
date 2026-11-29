import { env } from "cloudflare:workers";

export interface AppEnv {
  GITHUB_CLIENT_ID: string;
  GITHUB_CLIENT_SECRET: string;
  TEMPLATES: KVNamespace;
}

/**
 * Bindings are injected by the Cloudflare runtime. Reading them lazily keeps
 * module import side-effect free and works in both dev and production.
 */
export const appEnv = (): AppEnv => env as unknown as AppEnv;

export const isOAuthConfigured = (): boolean => {
  const bindings = appEnv();
  return Boolean(bindings.GITHUB_CLIENT_ID && bindings.GITHUB_CLIENT_SECRET);
};
