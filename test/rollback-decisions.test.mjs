import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadIssuePlan, parseReportUpload } from '../app/jira-evidence.mjs';
import { planRollback } from '../app/planner.mjs';
import { sampleReport } from '../app/sample-report.mjs';

const captured = Date.parse(sampleReport.capturedAt);
const results = ['pass', 'fail', 'unknown'];

// The captured checks cover, in order: provider first, consumer first, and both targets together.
function assess(providerFirst, consumerFirst, together) {
  const report = structuredClone(sampleReport);
  report.checks.forEach((check, index) => {
    check.result = [providerFirst, consumerFirst, together][index];
    delete check.statusMismatch;
  });
  return planRollback(report, captured);
}

test('an order is recommended only when it passes both steps and the other order does not', () => {
  for (const providerFirst of results) {
    for (const consumerFirst of results) {
      for (const together of results) {
        const { recommendedOrder } = assess(providerFirst, consumerFirst, together);
        const passing = together !== 'pass' ? [] : [
          ...(providerFirst === 'pass' ? ['provider-first'] : []),
          ...(consumerFirst === 'pass' ? ['consumer-first'] : []),
        ];
        assert.equal(recommendedOrder, passing.length === 1 ? passing[0] : null, [providerFirst, consumerFirst, together].join('/'));
      }
    }
  }
});

test('a failure in both orders is a conflict and a missing check stays unknown', () => {
  assert.equal(assess('fail', 'fail', 'pass').status, 'conflict');
  assert.equal(assess('pass', 'pass', 'fail').status, 'conflict');
  assert.equal(assess('fail', 'unknown', 'pass').status, 'unknown');
  assert.equal(assess('pass', 'pass', 'pass').status, 'verified');
});

test('a report stops giving an order 30 minutes after capture', () => {
  const deadline = captured + 30 * 60_000;
  assert.equal(planRollback(sampleReport, deadline - 1).recommendedOrder, 'consumer-first');
  const expired = planRollback(sampleReport, deadline);
  assert.equal(expired.problem, 'expired');
  assert.deepEqual(expired.orders, []);
});

test('a report is accepted only on the issue it was generated for', async () => {
  const contents = JSON.stringify(sampleReport);
  assert.ok(parseReportUpload(contents, sampleReport.issueKey, captured).report);
  assert.match(parseReportUpload(contents, 'OPS-42', captured).error, /different issue/);

  const upload = { publisher: 'publisher', uploadedAt: sampleReport.capturedAt, report: sampleReport };
  const plan = await loadIssuePlan({
    issueKey: 'OPS-42', trustedAccountId: 'publisher', now: captured,
    readAttachments: async () => [], readUpload: async () => upload,
  });
  assert.equal(plan.problem, 'wrong-issue');
});
