import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const [port, provider, policyFile] = process.argv.slice(2);
const origin = new URL(provider);
if (origin.hostname !== '127.0.0.1' || origin.protocol !== 'http:') {
  throw new Error('Use the local Open Policy Agent endpoint.');
}
const policy = await readFile(policyFile, 'utf8');
const response = await fetch(new URL('/v1/policies/release_review', origin), {
  method: 'PUT',
  headers: { 'content-type': 'text/plain' },
  body: policy,
});
if (!response.ok) {
  throw new Error('Open Policy Agent rejected the release policy (HTTP ' + response.status + ').');
}

function send(response, status, body) {
  response.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));
}

const service = createServer(async (request, response) => {
  if (request.method !== 'GET' || !request.url?.startsWith('/review?')) {
    send(response, 404, { error: 'Use GET /review with action and role parameters.' });
    return;
  }
  const parameters = new URL(request.url, 'http://127.0.0.1').searchParams;
  const action = parameters.get('action');
  const role = parameters.get('role');
  if (!action || !role || action.length > 120 || role.length > 80) {
    send(response, 400, { error: 'Provide an action and a role.' });
    return;
  }
  try {
    const result = await fetch(new URL('/v1/data/releases/allow', origin), {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ input: { action, role } }),
      signal: AbortSignal.timeout(3000),
    });
    const decision = await result.json();
    if (!result.ok || typeof decision.result !== 'boolean') throw new Error('Policy unavailable');
    send(response, 200, { allowed: decision.result });
  } catch {
    send(response, 503, { error: 'Could not get a policy decision.' });
  }
});
service.listen(Number(port), '127.0.0.1', () => console.log('Release Review is serving policy decisions.'));
