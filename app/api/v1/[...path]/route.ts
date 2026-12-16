import { cookies } from 'next/headers';
import type { NextRequest } from 'next/server';
import { handleFlightMock } from '../../../../server/flight-mock';

const cookieName = 'tripverse_session';
const localAuthDisabledCookie = 'tripverse_local_auth_disabled';
const backendOrigin = (process.env.LARAVEL_API_ORIGIN || 'http://127.0.0.1:8000')
  .replace(/\/$/, '');

async function handle(request: NextRequest) {
  const parts = (await request.nextUrl.pathname.split('/api/v1/')[1]?.split('/') ?? []).filter(Boolean);
  const path = parts.map(part => encodeURIComponent(decodeURIComponent(part))).join('/');
  if (request.headers.get('x-tripverse-adapter') === 'flight-mock') {
    if (process.env.MOCK_API !== 'true' || process.env.NODE_ENV === 'production') {
      return Response.json({ data: null, error: { code: 'MOCK_DISABLED', message: 'Mock flight checkout is disabled.', details: {} } }, { status: 404 });
    }
    const cookieStore = await cookies();
    const token = cookieStore.get(cookieName)?.value;
    if (!token) {
      return Response.json({ data: null, error: { code: 'UNAUTHORIZED', message: 'Authentication required', details: {} } }, { status: 401 });
    }
    return handleFlightMock(request, path, token);
  }
  if (!path || path === 'payments/webhook') {
    return Response.json({ message: 'This endpoint is not available to browser clients.' }, { status: 404 });
  }
  if (path === 'payments/mock-complete' && (process.env.NODE_ENV === 'production' || process.env.MOCK_API !== 'true')) {
    return Response.json({
      data: null,
      error: { code: 'MOCK_DISABLED', message: 'Mock payments are disabled.', details: {} },
    }, { status: 404 });
  }

  const cookieStore = await cookies();
  const sessionToken = cookieStore.get(cookieName)?.value;
  const localToken = process.env.NODE_ENV !== 'production'
    && cookieStore.get(localAuthDisabledCookie)?.value !== '1'
    ? process.env.LARAVEL_API_TOKEN
    : undefined;
  const token = sessionToken ?? localToken;

  if (path === 'logout' && !sessionToken) {
    cookieStore.delete(cookieName);
    cookieStore.set(localAuthDisabledCookie, '1', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 86_400,
    });
    return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
  }

  const headers = new Headers({ Accept: 'application/json' });
  if (token && path !== 'login' && path !== 'register') headers.set('Authorization', `Bearer ${token}`);
  const contentType = request.headers.get('content-type');
  if (contentType) headers.set('Content-Type', contentType);
  for (const name of ['idempotency-key', 'if-none-match']) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }

  let body: string | undefined;
  if (!['GET', 'HEAD'].includes(request.method)) body = await request.text();
  let upstream: Response;
  try {
    upstream = await fetch(`${backendOrigin}/api/v1/${path}${request.nextUrl.search}`, {
      method: request.method,
      headers,
      body,
      cache: 'no-store',
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    return Response.json({
      message: 'The travel API is unavailable. Check that the Laravel server is running.',
    }, { status: 502 });
  }

  const responseHeaders = new Headers({ 'Cache-Control': 'no-store' });
  for (const name of ['content-type', 'retry-after', 'x-ratelimit-limit', 'x-ratelimit-remaining']) {
    const value = upstream.headers.get(name);
    if (value) responseHeaders.set(name, value);
  }

  if (path === 'login' && upstream.ok) {
    const data = await upstream.json().catch(() => null);
    const session = await cookies();
    if (typeof data?.token === 'string') {
      session.set(cookieName, data.token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
        expires: data.expires_at ? new Date(data.expires_at) : new Date(Date.now() + 86_400_000),
      });
      session.delete(localAuthDisabledCookie);
    }
    if (data && typeof data === 'object') {
      delete data.token;
      delete data.token_type;
    }
    return Response.json(data, { status: upstream.status, headers: responseHeaders });
  }

  if (path === 'logout' && upstream.ok) {
    const session = await cookies();
    session.delete(cookieName);
    return new Response(null, { status: 204, headers: responseHeaders });
  }

  if (upstream.status === 401 && token) {
    const session = await cookies();
    session.delete(cookieName);
    if (process.env.LARAVEL_API_TOKEN && process.env.NODE_ENV !== 'production') {
      session.set(localAuthDisabledCookie, '1', {
        httpOnly: true,
        secure: false,
        sameSite: 'lax',
        path: '/',
        maxAge: 86_400,
      });
    }
  }

  const data = upstream.status === 204 ? null : await upstream.arrayBuffer();
  return new Response(data, { status: upstream.status, headers: responseHeaders });
}

export const GET = handle;
export const POST = handle;
export const DELETE = handle;
