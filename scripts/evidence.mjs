import { collectEvidence } from '../integration/pact-broker.mjs';
import { reportSource } from '../integration/report-source.mjs';
import { publishEvidence, requireIssueKey } from '../integration/jira-attachment.mjs';
import { planRollback } from '../app/planner.mjs';

async function run() {
  const issueKey = requireIssueKey(process.env.JIRA_ISSUE_KEY);
  const evidence = await collectEvidence(process.env, issueKey, reportSource('cli'));
  const plan = planRollback(evidence);
  if (!plan.orders.length) {
    throw new Error(plan.reason);
  }
  for (const order of plan.orders) {
    console.log(order.id + ': ' + order.status);
    for (const step of order.steps) console.log('  ' + step.service + ': ' + step.check.result);
  }
  if (process.argv.includes('--publish')) await publishEvidence(evidence);
}

try {
  await run();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
