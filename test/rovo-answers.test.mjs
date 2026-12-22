import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decision } from '../app/decision.mjs';
import { planRollback } from '../app/planner.mjs';
import { summarizePlan } from '../app/plan-summary.mjs';
import { samplePlan } from '../app/sample-plan.mjs';
import { sampleReport } from '../app/sample-report.mjs';

const captured = Date.parse(sampleReport.capturedAt);

test('Rovo gives the same answer as the panel', () => {
  const plan = planRollback(sampleReport, captured);
  const summary = summarizePlan(plan, 'OPS-42');
  const [, answer, reason] = decision(plan, 'both');
  assert.equal(summary.answer, answer);
  assert.ok(summary.reason.startsWith(reason));
  assert.match(summary.reason, /doesn't say whether a database changed/);
  assert.equal(summary.answer, 'Release Review first');
  assert.match(summary.reason, /expected 200 but was 400/);
  assert.equal(summary.orders[0].recommended, true);

  const expired = summarizePlan(planRollback(sampleReport, captured + 31 * 60_000), 'OPS-42');
  assert.equal(expired.status, 'unknown');
  assert.equal('orders' in expired, false);
});

test('Rovo labels the sample and never ties it to an issue', () => {
  const summary = summarizePlan(samplePlan());
  assert.equal(summary.sample, true);
  assert.equal('issue' in summary, false);
  assert.equal('expiresAt' in summary, false);
});
