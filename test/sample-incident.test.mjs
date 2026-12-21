import assert from 'node:assert/strict';
import { test } from 'node:test';
import { selectRollbackScope } from '../app/planner.mjs';
import { samplePlan } from '../app/sample-plan.mjs';

test('the sample keeps its captured result and stays marked as a sample', () => {
  const plan = samplePlan('pact');
  assert.equal(plan.sample, true);
  assert.equal(plan.recommendedOrder, 'consumer-first');
  assert.equal(selectRollbackScope(plan, 'provider').sample, true);
  assert.equal(selectRollbackScope(plan, 'provider').status, 'conflict');
});
