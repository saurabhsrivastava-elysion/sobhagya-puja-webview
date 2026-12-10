import { z } from 'zod';

/** Empty strings in .env count as unset. */
const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess((v) => (v === '' ? undefined : v), schema.optional());

const clientSchema = z.object({
  /** Sobhagya API gateway (https://micro.sobhagya.in). Services are reached at /auth, /puja, /calling. */
  VITE_API_URL: z.url(),
  /** Direct service URLs, for local development without the gateway. */
  VITE_AUTH_API_URL: optional(z.url()),
  VITE_PUJA_API_URL: optional(z.url()),
  VITE_CALLING_API_URL: optional(z.url()),
  /** Shows /dev/launch, which stands in for the Sobhagya app when opening the webview. */
  VITE_ENABLE_DEV_LAUNCHER: optional(z.enum(['true', 'false'])),
  /** Dev only: the browser reaches the gateway through the dev server's /__gw proxy (vite.config.ts). */
  VITE_DEV_PROXY: optional(z.enum(['true', 'false'])),
});

export type ClientEnv = z.infer<typeof clientSchema>;

let cached: ClientEnv | undefined;

export function getClientEnv(): ClientEnv {
  cached ??= clientSchema.parse({
    VITE_API_URL: import.meta.env.VITE_API_URL,
    VITE_AUTH_API_URL: import.meta.env.VITE_AUTH_API_URL,
    VITE_PUJA_API_URL: import.meta.env.VITE_PUJA_API_URL,
    VITE_CALLING_API_URL: import.meta.env.VITE_CALLING_API_URL,
    VITE_ENABLE_DEV_LAUNCHER: import.meta.env.VITE_ENABLE_DEV_LAUNCHER,
    VITE_DEV_PROXY: import.meta.env.VITE_DEV_PROXY,
  });
  return cached;
}

export type Service = 'auth' | 'puja' | 'calling';

const SERVICES: Record<
  Service,
  { direct: (env: ClientEnv) => string | undefined; prefix: string; socketPath?: string }
> = {
  auth: { direct: (env) => env.VITE_AUTH_API_URL, prefix: '/auth' },
  puja: { direct: (env) => env.VITE_PUJA_API_URL, prefix: '/puja', socketPath: '/puja-socket/socket.io' },
  calling: {
    direct: (env) => env.VITE_CALLING_API_URL,
    prefix: '/calling',
    socketPath: '/call-socket/socket.io',
  },
};

const trim = (url: string) => url.replace(/\/$/, '');

/** Same path as DEV_PROXY_PATH in vite.config.ts. */
const DEV_PROXY_PATH = '/__gw';

/** In the browser during `pnpm dev` with VITE_DEV_PROXY=true: the gateway through the dev server. */
function viaDevProxy(): boolean {
  return import.meta.env.DEV && typeof window !== 'undefined' && getClientEnv().VITE_DEV_PROXY === 'true';
}

/** The gateway as this side should call it (the server always calls it directly). */
function gatewayUrl(env: ClientEnv): string {
  return viaDevProxy() ? `${window.location.origin}${DEV_PROXY_PATH}` : trim(env.VITE_API_URL);
}

/** Base URL of a service's HTTP API: its direct URL when set, else the gateway prefix. */
export function serviceUrl(service: Service): string {
  const env = getClientEnv();
  const direct = SERVICES[service].direct(env);
  return direct ? trim(direct) : `${gatewayUrl(env)}${SERVICES[service].prefix}`;
}

/** Where a service's socket.io server is: the service itself, or the gateway's socket location. */
export function socketTarget(service: Exclude<Service, 'auth'>): { url: string; path: string } {
  const env = getClientEnv();
  const direct = SERVICES[service].direct(env);
  if (direct) return { url: trim(direct), path: '/socket.io' };
  const path = SERVICES[service].socketPath ?? '/socket.io';
  // socket.io reads a path in the URL as a namespace, so the proxy prefix goes into `path`.
  if (viaDevProxy()) return { url: window.location.origin, path: `${DEV_PROXY_PATH}${path}` };
  return { url: trim(env.VITE_API_URL), path };
}

/**
 * auth-service answers with gateway-relative paths (`/auth/api/...`). With a direct auth URL the
 * `/auth` prefix belongs to the gateway, not the service.
 */
export function authGatewayPathToUrl(path: string): string {
  const env = getClientEnv();
  if (env.VITE_AUTH_API_URL) return `${trim(env.VITE_AUTH_API_URL)}${path.replace(/^\/auth(?=\/)/, '')}`;
  return `${gatewayUrl(env)}${path}`;
}

/** Off unless VITE_ENABLE_DEV_LAUNCHER=true, so a shared test server behaves like production. */
export function devLauncherEnabled(): boolean {
  return getClientEnv().VITE_ENABLE_DEV_LAUNCHER === 'true';
}
