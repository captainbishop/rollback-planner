import { createServer } from 'node:http';

export function serveGate(approve) {
  const [port, reviewUrl] = process.argv.slice(2);
  const review = async (action, role) => {
    const url = new URL('/review', reviewUrl);
    url.search = new URLSearchParams({ action, role }).toString();
    const response = await fetch(url, { signal: AbortSignal.timeout(3000) });
    if (!response.ok) throw new Error('Release Review returned HTTP ' + response.status + '.');
    return (await response.json()).allowed === true;
  };
  createServer(async (request, response) => {
    const { pathname, searchParams } = new URL(request.url, 'http://127.0.0.1');
    if (request.method !== 'POST' || pathname !== '/deployments') {
      response.writeHead(404).end();
      return;
    }
    try {
      const approved = await approve(review, searchParams.get('action') ?? '', searchParams.get('role') ?? '');
      response.writeHead(approved ? 202 : 403).end();
    } catch {
      response.writeHead(503).end();
    }
  }).listen(Number(port), '127.0.0.1');
}
