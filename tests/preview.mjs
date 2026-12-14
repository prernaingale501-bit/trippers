import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';

const root = resolve('out');
const types = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
  '.geojson': 'application/json',
};
export async function startPreview() {
  const server = createServer(async (request, response) => {
    try {
      const path = new URL(request.url, 'http://localhost').pathname;
      if (!path.startsWith('/trippers/')) throw new Error('Invalid base path');
      let file = resolve(
        root,
        decodeURIComponent(path.slice('/trippers/'.length)),
      );
      if (file !== root && !file.startsWith(root + sep))
        throw new Error('Invalid path');
      if ((await stat(file)).isDirectory()) file = resolve(file, 'index.html');
      const content = await readFile(file);
      response
        .writeHead(200, {
          'Content-Type': types[extname(file)] ?? 'application/octet-stream',
        })
        .end(content);
    } catch {
      response.writeHead(404).end();
    }
  });
  await new Promise((ready, reject) =>
    server.once('error', reject).listen(0, '127.0.0.1', ready),
  );
  return { server, url: `http://127.0.0.1:${server.address().port}/trippers/` };
}
