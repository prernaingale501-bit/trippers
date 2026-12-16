import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { test } from 'node:test';
import { startPreview } from './preview.mjs';

test('same-origin proxy keeps Laravel bearer tokens in an HttpOnly cookie', async () => {
  const upstream = createServer(async (request, response) => {
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    const body = chunks.length ? JSON.parse(Buffer.concat(chunks).toString()) : {};
    response.setHeader('Content-Type', 'application/json');
    if (request.url === '/api/v1/login' && request.method === 'POST') {
      assert.deepEqual(body, { email: 'user@example.test', password: 'secret' });
      response.end(JSON.stringify({ token: 'backend-secret', token_type: 'Bearer', expires_at: '2099-01-01T00:00:00Z', user: { id: 1, name: 'Test User', email: body.email } }));
      return;
    }
    if (request.url === '/api/v1/me' && request.method === 'GET') {
      if (request.headers.authorization !== 'Bearer backend-secret') {
        response.statusCode = 401;
        response.end(JSON.stringify({ message: 'Unauthenticated' }));
        return;
      }
      response.end(JSON.stringify({ id: 1, name: 'Test User', email: 'user@example.test' }));
      return;
    }
    if (request.url === '/api/v1/logout' && request.method === 'POST') {
      response.statusCode = 204;
      response.end();
      return;
    }
    response.statusCode = 404;
    response.end(JSON.stringify({ message: 'Not found', requested: `${request.method} ${request.url}` }));
  });
  await new Promise((resolve, reject) => {
    upstream.once('error', reject);
    upstream.listen(0, '127.0.0.1', resolve);
  });
  const { port } = upstream.address();
  const preview = await startPreview({ LARAVEL_API_ORIGIN: `http://127.0.0.1:${port}` });
  const endpoint = (path) => new URL(`/trippers/api/v1${path}`, preview.url);
  try {
    const login = await fetch(endpoint('/login'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'user@example.test', password: 'secret' }),
    });
    const loginText = await login.text();
    assert.equal(login.status, 200, `Proxy login failed at ${endpoint('/login')} with ${loginText}`);
    const loginData = JSON.parse(loginText);
    assert.deepEqual(loginData, { expires_at: '2099-01-01T00:00:00Z', user: { id: 1, name: 'Test User', email: 'user@example.test' } });
    assert.equal('token' in loginData, false);
    const setCookie = login.headers.get('set-cookie') ?? '';
    assert.match(setCookie, /HttpOnly/i);
    assert.match(setCookie, /SameSite=Lax/i);
    assert.match(setCookie, /Secure/i);
    const cookie = setCookie.split(';', 1)[0];

    const unauthenticated = await fetch(endpoint('/me'));
    assert.equal(unauthenticated.status, 401);
    const profile = await fetch(endpoint('/me'), { headers: { Cookie: cookie } });
    assert.equal(profile.status, 200);
    assert.deepEqual(await profile.json(), { id: 1, name: 'Test User', email: 'user@example.test' });

    const expired = await fetch(endpoint('/me'), { headers: { Cookie: 'tripverse_session=expired-token' } });
    assert.equal(expired.status, 401);
    assert.match(expired.headers.get('set-cookie') ?? '', /Max-Age=0|Expires=/i);

    const logout = await fetch(endpoint('/logout'), { method: 'POST', headers: { Cookie: cookie } });
    assert.equal(logout.status, 204);
    assert.match(logout.headers.get('set-cookie') ?? '', /Max-Age=0|Expires=/i);
  } finally {
    preview.server.close();
    await new Promise((resolve) => upstream.close(resolve));
  }
});
