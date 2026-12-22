import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { appendFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as wait } from 'node:timers/promises';
import { decision } from '../app/decision.mjs';
import { planChain } from '../app/chain-planner.mjs';
import { reportFromResults } from '../integration/ci-results.mjs';
import { reportSource } from '../integration/report-source.mjs';

const root = fileURLToPath(new URL('.', import.meta.url));
const runtime = process.env.ROLLBACK_VALIDATION_RUNTIME;
const issueKey = process.env.ROLLBACK_JIRA_ISSUE;
const ports = { policy: 19201, review: 19202, gate: 19203 };
const local = name => 'http://127.0.0.1:' + ports[name];
const gate = 'Deploy Gate';
const review = 'Release Review';
const policy = 'Open Policy Agent';

async function digest(...files) {
  const hash = createHash('sha256');
  for (const file of files) hash.update(await readFile(file));
  return 'sha256:' + hash.digest('hex');
}

async function release(args, files) {
  return { args, version: await digest(...files) };
}

const opa = version => release([join(runtime, 'opa-' + version)], [join(runtime, 'opa-' + version)]);
const reviewer = file => release([file], [join(root, 'decision-service.mjs'), join(root, file)]);
const gateway = file => release([file], [join(root, 'deploy-gate.mjs'), join(root, file)]);

const releases = {
  [policy]: { current: await opa('1.0.1'), target: await opa('0.37.2') },
  [review]: { current: await reviewer('releases-review.rego'), target: await reviewer('releases-compatible.rego') },
  [gate]: { current: await gateway('deploy-gate-delegated.mjs'), target: await gateway('deploy-gate-local.mjs') },
};

function launch(command, args) {
  return spawn(command, args, { cwd: root, stdio: 'ignore' });
}

async function reachable(url, child) {
  for (let attempt = 0; attempt < 60; attempt++) {
    if (child.exitCode !== null) return false;
    try {
      await fetch(url, { signal: AbortSignal.timeout(900) });
      return true;
    } catch {
      await wait(100);
    }
  }
  throw new Error('No response from ' + url);
}

async function using(run) {
  const children = [];
  try {
    return await run((command, args) => {
      const child = launch(command, args);
      children.push(child);
      return child;
    });
  } finally {
    for (const child of children) {
      if (child.exitCode !== null) continue;
      const exited = once(child, 'exit');
      child.kill();
      await exited;
    }
  }
}

async function startPolicy(start, opaRelease) {
  const child = start(opaRelease.args[0], ['run', '--server', '--addr=127.0.0.1:' + ports.policy]);
  assert.ok(await reachable(local('policy') + '/health', child), 'Open Policy Agent did not start.');
}

const startReview = (start, reviewRelease) => start(process.execPath,
  ['decision-service.mjs', String(ports.review), local('policy'), ...reviewRelease.args]);

// Release Review installs its policy when it starts, so an incompatible pair shows up as a rejected policy.
function checkReview(reviewRelease, opaRelease) {
  return using(async start => {
    await startPolicy(start, opaRelease);
    const source = await readFile(join(root, reviewRelease.args[0]), 'utf8');
    const { status } = await fetch(local('policy') + '/v1/policies/release_review', {
      method: 'PUT', headers: { 'content-type': 'text/plain' }, body: source,
    });
    if (status !== 200) return { result: 'fail', detail: 'the policy was rejected (expected 200 but was ' + status + ')' };
    const child = startReview(start, reviewRelease);
    assert.ok(await reachable(local('review') + '/review', child), 'Release Review did not start.');
    const response = await fetch(local('review') + '/review?action=release%3Adeploy&role=maintainer');
    assert.equal((await response.json()).allowed, true);
    return { result: 'pass', detail: 'The policy installed and approved a maintainer.' };
  });
}

function checkGate(gateRelease, reviewRelease) {
  return using(async start => {
    await startPolicy(start, releases[policy].current);
    const reviewChild = startReview(start, reviewRelease);
    assert.ok(await reachable(local('review') + '/review', reviewChild), 'Release Review did not start.');
    const gateChild = start(process.execPath, [...gateRelease.args, String(ports.gate), local('review')]);
    assert.ok(await reachable(local('gate') + '/', gateChild), 'Deploy Gate did not start.');
    for (const [role, expected] of [['maintainer', 202], ['viewer', 403]]) {
      const { status } = await fetch(local('gate') + '/deployments?action=release%3Adeploy&role=' + role, { method: 'POST' });
      if (status !== expected) {
        const outcome = status === 202 ? 'accepted' : 'refused';
        return { result: 'fail', detail: 'a ' + role + "'s deployment was " + outcome + ' (expected ' + expected + ' but was ' + status + ')' };
      }
    }
    return { result: 'pass', detail: 'Accepted a maintainer and refused a viewer.' };
  });
}

const run = reportSource('local-checks');
const checks = [];
for (const [consumer, provider, check] of [[gate, review, checkGate], [review, policy, checkReview]]) {
  for (const consumerState of ['current', 'target']) {
    for (const providerState of ['current', 'target']) {
      const [left, right] = [releases[consumer][consumerState], releases[provider][providerState]];
      const outcome = await check(left, right);
      checks.push({ consumer, consumerVersion: left.version, provider, providerVersion: right.version, ...outcome, ...(run.url && { url: run.url }) });
      console.log(consumer + ' (' + consumerState + ') with ' + provider + ' (' + providerState + '): ' + outcome.result + ', ' + outcome.detail);
    }
  }
}

const results = {
  environment: 'release-pipeline',
  services: [gate, review, policy].map(name => ({ name, current: releases[name].current.version, target: releases[name].target.version })),
  dependencies: [{ consumer: gate, provider: review }, { consumer: review, provider: policy }],
  databases: [],
  checks,
};
const report = reportFromResults(results, issueKey, run);
const plan = planChain(report);
assert.equal(plan.status, 'verified');
assert.deepEqual(plan.orders[0].steps.map(step => step.name), [gate, review, policy]);
assert.deepEqual(plan.orderCount, { passing: 1, total: 6 });
assert.match(checks.find(item => item.consumer === gate && item.result === 'fail').detail, /viewer's deployment was accepted \(expected 403 but was 202\)/);
assert.match(checks.find(item => item.consumer === review && item.result === 'fail').detail, /expected 200 but was 400/);

const output = join(runtime, 'evidence');
await mkdir(output, { recursive: true });
await writeFile(join(output, 'three-service-evidence.json'), JSON.stringify(report, null, 2));
const [, title, reason] = decision(plan);
console.log(title + '. ' + reason);
if (process.env.GITHUB_STEP_SUMMARY) {
  await appendFile(process.env.GITHUB_STEP_SUMMARY, ['## Three-service rollback', '', '**' + title + '.** ' + reason, ''].join('\n'));
}
