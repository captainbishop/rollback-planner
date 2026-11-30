import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { request as httpRequest } from 'node:http';
import { createServer as createTlsServer } from 'node:https';
import { appendFile, readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as wait } from 'node:timers/promises';
import { collectEvidence } from '../integration/pact-broker.mjs';
import { reportSource } from '../integration/report-source.mjs';
import { planRollback, selectRollbackScope } from '../app/planner.mjs';
import { parseReportUpload } from '../app/jira-evidence.mjs';
import { archiveRecordPath } from '../app/record-archive.mjs';

const root = fileURLToPath(new URL('.', import.meta.url));
const pact = join(root, 'node_modules/@pact-foundation/pact-cli/bin/pact.js');
const runtime = process.env.ROLLBACK_VALIDATION_RUNTIME;
const issueKey = process.env.ROLLBACK_JIRA_ISSUE;
if (!runtime || !/^[A-Z][A-Z0-9_]{0,20}-[1-9]\d*$/.test(issueKey ?? '')) {
  throw new Error('Run validation/run.sh with the Jira issue key.');
}
const output = join(runtime, 'evidence');
const broker = 'http://127.0.0.1:19294';
const environment = 'rollback-planner-integration';
const consumerName = 'Release Review';
const providerName = 'Open Policy Agent';
const brokerReadUrl = 'https://127.0.0.1:19443';
const brokerToken = randomUUID();
const children = [];
const consumers = [
  { key: 'compatible', file: 'releases-compatible.rego', requiresRole: false },
  { key: 'review', file: 'releases-review.rego', requiresRole: true },
];
const providers = [
  { key: 'previous', version: '0.37.2', port: 19181 },
  { key: 'current', version: '1.0.1', port: 19182 },
];

function sha256(...buffers) {
  const hash = createHash('sha256');
  for (const buffer of buffers) hash.update(buffer);
  return 'sha256:' + hash.digest('hex');
}

function runPact(args, accepted = [0]) {
  const processResult = spawnSync(process.execPath, [pact, ...args], {
    cwd: root, encoding: 'utf8', windowsHide: true, timeout: 45_000,
    env: { ...process.env, PACT_DO_NOT_TRACK: 'true' },
  });
  if (processResult.error) throw processResult.error;
  if (!accepted.includes(processResult.status)) {
    throw new Error('Pact command returned ' + processResult.status + '\n' + processResult.stderr + processResult.stdout);
  }
  return processResult;
}

function start(exe, args) {
  const child = spawn(exe, args, { cwd: root, stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true });
  children.push(child);
  child.stderr.on('data', data => { child.details = ((child.details ?? '') + String(data)).slice(-3000); });
  return child;
}

async function ready(url, child) {
  for (let attempt = 0; attempt < 45; attempt++) {
    if (child.exitCode !== null) throw new Error(child.details || 'The service exited before becoming ready.');
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(900) });
      if (response.ok) return response;
    } catch {}
    await wait(250);
  }
  throw new Error('The service did not respond on ' + url + '. ' + (child.details ?? ''));
}

async function prepare() {
  await mkdir(output, { recursive: true });
  const application = await readFile(join(root, 'decision-service.mjs'));
  for (const consumer of consumers) {
    const policy = await readFile(join(root, consumer.file));
    consumer.digest = sha256(application, policy);
    consumer.contract = join(output, consumer.key + '.json');
    const pactDocument = {
      consumer: { name: consumerName },
      provider: { name: providerName },
      interactions: [{
        description: 'Install the ' + consumer.key + ' release review policy',
        request: {
          method: 'PUT',
          path: '/v1/policies/release_review',
          headers: { 'Content-Type': 'text/plain' },
          body: policy.toString('utf8'),
        },
        response: { status: 200 },
      }],
      metadata: { pactSpecification: { version: '3.0.0' } },
    };
    await writeFile(consumer.contract, JSON.stringify(pactDocument, null, 2));
    runPact(['broker', 'publish', consumer.contract, '--consumer-app-version', consumer.digest,
      '--tag', consumer.key, '--broker-base-url', broker]);
  }
  for (const provider of providers) {
    const executable = join(runtime, 'opa-' + provider.version);
    provider.digest = sha256(await readFile(executable));
    provider.child = start(executable, ['run', '--server', '--addr=127.0.0.1:' + provider.port]);
    await ready('http://127.0.0.1:' + provider.port + '/health', provider.child);
  }
}

async function exercise(consumer, provider, port, keepRunning) {
  const child = start(process.execPath, ['decision-service.mjs', String(port),
    'http://127.0.0.1:' + provider.port, consumer.file]);
  const url = 'http://127.0.0.1:' + port + '/review';
  const allowed = await ready(url + '?action=release%3Ainspect&role=maintainer', child);
  assert.equal((await allowed.json()).allowed, true);
  const unrelated = await fetch(url + '?action=other%3Ainspect&role=maintainer');
  assert.equal((await unrelated.json()).allowed, false);
  const viewer = await fetch(url + '?action=release%3Ainspect&role=viewer');
  assert.equal((await viewer.json()).allowed, !consumer.requiresRole);
  if (!keepRunning) child.kill();
  return child;
}

function record(service, version) {
  runPact(['broker', 'record-deployment', '--pacticipant', service, '--version', version,
    '--environment', environment, '--broker-base-url', broker]);
}

async function collectReport(environmentId) {
  const proxy = createTlsServer({
    cert: await readFile(join(runtime, 'broker.crt')),
    key: await readFile(join(runtime, 'broker.key')),
  }, (request, response) => {
    if (request.method !== 'GET' || !request.url?.startsWith('/') || request.url.startsWith('//')
      || request.headers.authorization !== 'Bearer ' + brokerToken) {
      response.writeHead(403).end();
      return;
    }
    const backend = httpRequest({
      hostname: '127.0.0.1', port: 19294, path: request.url,
      headers: {
        accept: 'application/hal+json', host: '127.0.0.1:19443',
        'x-forwarded-host': '127.0.0.1:19443', 'x-forwarded-proto': 'https',
      },
    }, upstream => {
      response.writeHead(upstream.statusCode, { 'content-type': 'application/hal+json' });
      upstream.pipe(response);
    });
    backend.on('error', () => response.writeHead(502).end());
    backend.setTimeout(4000, () => backend.destroy());
    backend.end();
  });
  await new Promise((resolve, reject) => {
    proxy.once('error', reject);
    proxy.listen(19443, '127.0.0.1', resolve);
  });

  try {
    const report = await collectEvidence({
      PACT_BROKER_URL: brokerReadUrl, PACT_BROKER_TOKEN: brokerToken,
      PACT_ENVIRONMENT_ID: environmentId,
      PACT_CONSUMER: consumerName, PACT_PROVIDER: providerName,
      PACT_CONSUMER_TARGET: consumers[0].digest, PACT_PROVIDER_TARGET: providers[0].digest,
    }, issueKey, reportSource('local-pact'));
    const plan = planRollback(report);
    assert.equal(plan.recommendedOrder, 'consumer-first');
    assert.deepEqual(plan.orders.map(order => order.status), ['conflict', 'verified']);
    for (const [role, expected] of [['consumer', 'pass'], ['provider', 'fail']]) {
      const single = selectRollbackScope(plan, role);
      assert.equal(single.orders.length, 1);
      const [step] = single.orders[0].steps;
      assert.equal(single.orders[0].steps.length, 1);
      assert.equal(step.check.result, expected);
      assert.equal(step.versions[role].version, plan.deployments[role].target.version);
      const held = role === 'consumer' ? 'provider' : 'consumer';
      assert.equal(step.versions[held].version, plan.deployments[held].current.version);
    }
    assert.equal(plan.orders.flatMap(order => order.steps).every(step => Boolean(step.check.url)), true);
    const links = new Set([...report.deployments, ...report.checks].map(record => record.url));
    report.source.archive = 'pact-records-v1';
    report.records = {};
    for (const url of links) {
      const path = new URL(url).pathname;
      const response = await fetch(broker + path, {
        headers: { accept: 'application/hal+json' },
        redirect: 'error',
        signal: AbortSignal.timeout(10_000),
      });
      assert.equal(response.ok, true, 'Could not export Pact Broker record ' + path);
      const document = await response.json();
      report.records[url] = document;
      const file = join(output, await archiveRecordPath(url));
      await mkdir(dirname(file), { recursive: true });
      await writeFile(file, JSON.stringify({ url, document }, null, 2));
    }
    const contents = JSON.stringify(report, null, 2);
    const upload = parseReportUpload(contents, issueKey);
    assert.ok(upload.report, upload.error);
    const { source } = planRollback(upload.report);
    const rejected = report.checks.find(check => check.result === 'fail');
    assert.ok(source.archive[rejected.url].testResults.some(test => test.success === false
      && test.mismatches?.some(mismatch => mismatch.attribute === 'status' && mismatch.description === 'expected 200 but was 400')));
    assert.equal(links.size, 7);
    for (const url of links) {
      const file = join(output, 'records', sha256(Buffer.from(url)).slice(7) + '.json');
      assert.deepEqual(JSON.parse(await readFile(file, 'utf8')), { url, document: source.archive[url] });
    }
    await writeFile(join(output, 'rollback-evidence.json'), contents);
    if (process.env.GITHUB_STEP_SUMMARY) {
      const rows = plan.orders.map(order => {
        const [first, second] = order.steps;
        const service = first.versions[first.service].name;
        return '| ' + service + ' first | ' + first.check.result + ' | ' + second.check.result + ' |';
      });
      await appendFile(process.env.GITHUB_STEP_SUMMARY, [
        '## Rollback contract results', '',
        '| Rollback order | First step | Second step |', '| --- | --- | --- |', ...rows, '',
        'The first-step result also applies when only that service is rolled back.', '',
        'Report for `' + issueKey + '`. Valid until **' + new Date(plan.expiresAt).toISOString() + '**.',
        'Download the evidence archive from this run for the report and its Pact Broker records.', '',
      ].join('\n'));
    }
    console.log('The Rollback Planner collector confirmed the recorded pairings and selected Release Review first.');
  } finally {
    await new Promise(resolve => proxy.close(resolve));
  }
}

try {
  await prepare();
  runPact(['broker', 'create-environment', '--name', environment, '--broker-base-url', broker]);
  const response = await fetch(broker + '/environments', { headers: { accept: 'application/hal+json' } });
  assert.equal(response.ok, true, 'The Broker environment list was unavailable.');
  const liveEnvironment = (await response.json())._embedded?.environments?.find(item => item.name === environment);
  assert.ok(liveEnvironment?.uuid, 'The Broker did not return the deployment environment UUID.');

  const results = [];
  let runningReview;
  for (const [providerIndex, provider] of providers.entries()) {
    const deployedConsumer = consumers[provider.key === 'previous' ? 0 : 1];
    runPact(['verifier', '--broker-url', broker, '--provider-name', providerName, '--hostname', '127.0.0.1',
      '--port', String(provider.port), '--provider-version', provider.digest, '--publish',
      ...consumers.flatMap(consumer => ['--consumer-version-selectors', JSON.stringify({ tag: consumer.key, latest: true })])],
    [provider.key === 'previous' ? 1 : 0]);
    for (const [consumerIndex, consumer] of consumers.entries()) {
      const shouldPass = provider.key === 'current' || consumer.key === 'compatible';
      const jsonReport = join(output, consumer.key + '-opa-' + provider.version + '.json');
      const result = runPact(['verifier', '--file', consumer.contract, '--hostname', '127.0.0.1',
        '--port', String(provider.port), '--json', jsonReport], [shouldPass ? 0 : 1]);
      if (!shouldPass && !/400/.test(result.stdout + result.stderr)) {
        throw new Error('The previous OPA did not fail with the expected real policy rejection.');
      }
      if (shouldPass && consumer !== deployedConsumer) {
        await exercise(consumer, provider, 19186 + providerIndex * 2 + consumerIndex);
      }
      results.push({ consumer: consumer.key, provider: provider.version, compatible: shouldPass });
      console.log(consumer.key + ' with OPA ' + provider.version + ': ' + (shouldPass ? 'passed' : 'HTTP 400 policy rejection'));
    }
    if (runningReview) runningReview.kill();
    runningReview = await exercise(deployedConsumer, provider, provider.key === 'previous' ? 19191 : 19192, true);
    record(providerName, provider.digest);
    record(consumerName, deployedConsumer.digest);
  }

  await collectReport(liveEnvironment.uuid);
  await writeFile(join(output, 'versions.json'), JSON.stringify({
    consumer: consumerName, provider: providerName, environment,
    consumers: consumers.map(({ key, digest }) => ({ key, digest })),
    providers: providers.map(({ key, digest, version }) => ({ key, digest, version })),
    compatibilityResults: results,
  }, null, 2));
} finally {
  for (const child of children) if (child.exitCode === null) child.kill();
}
