import { spawn } from 'node:child_process';
import { createServer } from 'node:net';

export async function startPreview(extraEnv = {}) {
  const reservation = createServer();
  await new Promise((resolve, reject) => {
    reservation.once('error', reject);
    reservation.listen(0, '127.0.0.1', resolve);
  });
  const { port } = reservation.address();
  await new Promise((resolve) => reservation.close(resolve));

  const server = spawn('node', ['node_modules/next/dist/bin/next', 'start', '--hostname', '127.0.0.1', '--port', String(port)], {
    env: { ...process.env, NEXT_PUBLIC_BASE_PATH: '', ...extraEnv },
    stdio: 'ignore',
  });
  const url = `http://127.0.0.1:${port}/trippers/`;
  const deadline = Date.now() + 20_000;
  while (Date.now() < deadline) {
    if (server.exitCode !== null) throw new Error('Next.js preview server exited before it was ready.');
    try {
      const response = await fetch(url);
      if (response.ok) return {
        server: { close: () => server.kill() },
        url,
      };
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  }
  server.kill();
  throw new Error('Next.js preview server did not become ready.');
}
