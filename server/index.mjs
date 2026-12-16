import { createServer } from 'node:http';
import {
  requestProvider,
  validateItinerary,
  validateQuotes,
  validateSearchRequest,
} from './providers.mjs';

const {
  PORT = '8787',
  TRIPVERSE_ORIGIN,
  ITINERARY_PROVIDER_URL,
  ITINERARY_PROVIDER_TOKEN,
  SEARCH_PROVIDER_URL,
  SEARCH_PROVIDER_TOKEN,
} = process.env;

async function readJson(req) {
  let length = 0;
  const chunks = [];
  for await (const chunk of req) {
    length += chunk.length;
    if (length > 12_000) throw new Error('Request too large');
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

const server = createServer(async (req, res) => {
  const reply = (status, body) => {
    res.writeHead(status, {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    });
    res.end(body === undefined ? undefined : JSON.stringify(body));
  };
  const allowed = TRIPVERSE_ORIGIN && req.headers.origin === TRIPVERSE_ORIGIN;
  if (!allowed) return reply(403, { error: 'Origin denied' });
  res.setHeader('Access-Control-Allow-Origin', TRIPVERSE_ORIGIN);
  res.setHeader('Vary', 'Origin');
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    return reply(204);
  }
  if (
    req.method !== 'POST' ||
    !['/itinerary', '/travel-search'].includes(req.url)
  )
    return reply(404, { error: 'Unknown route' });
  if (!req.headers['content-type']?.startsWith('application/json'))
    return reply(415, { error: 'JSON required' });
  let body;
  try {
    body = await readJson(req);
  } catch {
    return reply(400, { error: 'Invalid request body' });
  }
  const itinerary = req.url === '/itinerary';
  if (
    itinerary
      ? !body ||
        typeof body.prompt !== 'string' ||
        !body.prompt.trim() ||
        body.prompt.length > 1200 ||
        typeof body.origin !== 'string' ||
        body.origin.length > 100
      : !validateSearchRequest(body)
  ) {
    return reply(400, { error: 'Invalid request fields' });
  }
  const endpoint = itinerary ? ITINERARY_PROVIDER_URL : SEARCH_PROVIDER_URL;
  if (!endpoint) return reply(503, { error: 'Provider unavailable' });
  try {
    const result = await requestProvider(
      endpoint,
      itinerary ? ITINERARY_PROVIDER_TOKEN : SEARCH_PROVIDER_TOKEN,
      body,
      itinerary ? validateItinerary : validateQuotes,
    );
    return reply(200, result);
  } catch {
    return reply(502, { error: 'Provider response unavailable' });
  }
});
server.listen(Number(PORT), process.env.HOST || '127.0.0.1');
