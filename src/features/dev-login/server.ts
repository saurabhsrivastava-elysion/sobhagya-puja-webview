import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';

import { serviceUrl } from '@/lib/env';

/**
 * Development login, the same idea as the baatein webview's /internal/auth: sign in with a phone
 * number and OTP, then open Pooja exactly as the Sobhagya app does (webview-session → activation →
 * cookie). It runs on this app's server because auth-service returns the refresh token as an
 * httpOnly cookie the browser cannot read; the tokens never reach the browser.
 *
 * Default-deny: only when the server has ENABLE_DEV_LOGIN=true (a runtime variable, not VITE_*, so a
 * production build cannot turn it on by accident). Never set it on the production Worker.
 */

function isEnabled(): boolean {
  return process.env.ENABLE_DEV_LOGIN === 'true';
}

function assertEnabled(): void {
  if (!isEnabled()) throw new Error('Development login is not available.');
}

const phoneSchema = z
  .string()
  .trim()
  .regex(/^\d{10}$/, 'Enter a 10-digit mobile number');

/** auth-service answers 200 `{ success: false, message }` for most refusals. */
async function readJson(res: Response): Promise<Record<string, unknown>> {
  const body: unknown = await res.json().catch(() => null);
  return body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
}

function failure(body: Record<string, unknown>, res: Response, fallback: string): string | null {
  if (res.ok && body.success !== false) return null;
  return typeof body.message === 'string' && body.message ? body.message : `${fallback} (${res.status})`;
}

async function post(url: string, body: unknown, headers: Record<string, string> = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);
  try {
    return await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch {
    throw new Error(`Could not reach ${new URL(url).host}.`);
  } finally {
    clearTimeout(timer);
  }
}

/** Whether the page should show at all. */
export const devLoginStatus = createServerFn({ method: 'GET' }).handler(() => ({ enabled: isEnabled() }));

export const devSendOtp = createServerFn({ method: 'POST' })
  .validator(z.object({ phone: phoneSchema }))
  .handler(async ({ data }) => {
    assertEnabled();
    const res = await post(`${serviceUrl('auth')}/api/signup-login/send-otp`, { phone: data.phone });
    const error = failure(await readJson(res), res, 'Could not send the OTP');
    if (error) throw new Error(error);
    return { sent: true };
  });

export const devVerifyOtp = createServerFn({ method: 'POST' })
  .validator(z.object({ phone: phoneSchema, otp: z.string().trim().regex(/^\d{3,5}$/, 'Enter the OTP') }))
  .handler(async ({ data }) => {
    assertEnabled();

    // 1. OTP → app tokens: access token in the `auth-token` header, refresh token in a `token` cookie.
    const login = await post(`${serviceUrl('auth')}/api/signup-login/verify-otp`, {
      phone: data.phone,
      otp: data.otp,
      notifyToken: 'PUJA_WEBVIEW_DEV_LOGIN',
    });
    const loginBody = await readJson(login);
    const loginError = failure(loginBody, login, 'Could not verify the OTP');
    if (loginError) throw new Error(loginError);

    const accessToken = login.headers.get('auth-token') ?? '';
    const refreshToken =
      login.headers
        .getSetCookie()
        .map((c) => /(?:^|;\s*)token=([^;]+)/.exec(c)?.[1])
        .find(Boolean) ?? '';
    if (!accessToken || !refreshToken) throw new Error('auth-service sent no tokens.');

    // 2. Tokens → a one-minute activation link, exactly as the app asks for it.
    const session = await post(`${serviceUrl('puja')}/api/webview-session`, undefined, {
      Authorization: `Bearer ${accessToken}`,
      cookies: refreshToken,
    });
    const sessionBody = await readJson(session);
    const sessionError = failure(sessionBody, session, 'Could not start the Pooja session');
    if (sessionError) throw new Error(sessionError);
    const sessionData = sessionBody.data as { activatePath?: unknown } | undefined;
    if (typeof sessionData?.activatePath !== 'string') throw new Error('puja-service sent no activation link.');

    const user = loginBody.data as { role?: unknown } | undefined;
    // Only the gateway-relative activation path goes back to the browser, never a token.
    return { activatePath: sessionData.activatePath, role: typeof user?.role === 'string' ? user.role : null };
  });
