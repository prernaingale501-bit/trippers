import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  requestProvider,
  validateItinerary,
  validateQuotes,
  validateSearchRequest,
} from '../server/providers.mjs';

test('validates itinerary and supplier result contracts', () => {
  assert.deepEqual(
    validateItinerary({
      place: 'Bali',
      activities: ['Visit Ubud'],
      invented: 'discard',
    }),
    { place: 'Bali', activities: ['Visit Ubud'] },
  );
  assert.throws(() => validateItinerary({ place: 'Bali', activities: [] }));
  assert.throws(() =>
    validateQuotes([{ name: 'Hotel', detail: 'Sample', price: -4 }]),
  );
  assert.equal(
    validateSearchRequest({
      service: 'Holidays',
      fields: { country: 'Japan' },
    }),
    true,
  );
  assert.equal(
    validateSearchRequest({ service: 'Hotels', fields: { rooms: 4 } }),
    false,
  );
  assert.equal(
    validateSearchRequest({ service: 'Unsupported', fields: {} }),
    false,
  );
});

test('keeps bearer tokens on the server and rejects failed or insecure upstream requests', async () => {
  const body = { prompt: 'Visit Tokyo', origin: 'Mumbai' };
  const result = await requestProvider(
    'https://example.test/itinerary',
    'fixture-secret',
    body,
    validateItinerary,
    async (url, options) => {
      assert.equal(url.protocol, 'https:');
      assert.equal(options.headers.Authorization, 'Bearer fixture-secret');
      assert.equal(options.redirect, 'error');
      assert.deepEqual(JSON.parse(options.body), body);
      return Response.json({
        place: 'Tokyo',
        activities: ['Walk around Asakusa'],
      });
    },
  );
  assert.equal(result.place, 'Tokyo');
  await assert.rejects(
    requestProvider(
      'http://example.test/',
      'fixture-secret',
      body,
      validateItinerary,
    ),
  );
  await assert.rejects(
    requestProvider(
      'https://example.test/',
      '',
      body,
      validateItinerary,
      async () => new Response(null, { status: 429 }),
    ),
  );
});
