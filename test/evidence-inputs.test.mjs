import assert from 'node:assert/strict';
import { test } from 'node:test';
import { collectEvidence } from '../integration/pact-broker.mjs';
import { loadIssuePlan } from '../app/jira-evidence.mjs';
import { immutableVersion, planRollback } from '../app/planner.mjs';

test('a missing evidence report yields no recommendation', () => {
  const plan = planRollback(undefined);
  assert.equal(plan.status, 'unknown');
  assert.equal(plan.recommendedOrder, null);
  assert.deepEqual(plan.orders, []);
});

test('an issue cannot display a result without a configured report publisher', async () => {
  const plan = await loadIssuePlan({});
  assert.equal(plan.status, 'unknown');
  assert.match(plan.reason, /choose a report publisher in Rollback Planner settings/);
});

test('the collector requires a configured broker before reading deployments', async () => {
  await assert.rejects(collectEvidence({}, undefined, undefined), /Configure the Pact Broker/);
});

test('mutable labels cannot be used as exact artifact identities', () => {
  assert.equal(immutableVersion('latest'), false);
  assert.equal(immutableVersion('v2.4.0'), false);
  assert.equal(immutableVersion(undefined), false);
});
