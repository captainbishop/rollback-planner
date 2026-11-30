import { randomUUID } from 'node:crypto';
import { collectEvidence } from '../integration/pact-broker.mjs';
import { reportFilename } from '../app/jira-evidence.mjs';
import { planRollback } from '../app/planner.mjs';

async function jiraApiRoot(site, scopedToken) {
  if (!scopedToken) return site;

  const response = await fetch(site + '/_edge/tenant_info', {
    headers: { Accept: 'application/json' },
    redirect: 'error',
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error('Atlassian could not look up the Jira site ID (HTTP ' + response.status + ').');
  const { cloudId } = await response.json();
  if (typeof cloudId !== 'string' || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(cloudId)) {
    throw new Error('Atlassian returned an invalid Jira site ID.');
  }
  return 'https://api.atlassian.com/ex/jira/' + cloudId;
}

async function publishEvidence(report) {
  const { JIRA_BASE_URL, JIRA_CI_EMAIL, JIRA_CI_API_TOKEN, JIRA_CI_SCOPED_TOKEN } = process.env;
  if (!/^https:\/\/[a-z0-9][a-z0-9-]*\.atlassian\.net\/?$/i.test(JIRA_BASE_URL ?? '')
    || !JIRA_CI_EMAIL || !JIRA_CI_API_TOKEN) {
    throw new Error('Set the Jira Cloud URL and CI account credentials before publishing.');
  }

  const data = new FormData();
  data.set('file', new Blob([JSON.stringify(report)], { type: 'application/json' }), reportFilename);
  const site = JIRA_BASE_URL.replace(/\/$/, '');
  const apiRoot = await jiraApiRoot(site, JIRA_CI_SCOPED_TOKEN === 'true');
  const authorization = 'Basic ' + Buffer.from(JIRA_CI_EMAIL + ':' + JIRA_CI_API_TOKEN).toString('base64');
  const response = await fetch(apiRoot + '/rest/api/3/issue/' + report.issueKey + '/attachments', {
    method: 'POST',
    headers: { Authorization: authorization, 'X-Atlassian-Token': 'no-check' },
    body: data,
    redirect: 'error',
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) throw new Error('Jira rejected the report (HTTP ' + response.status + ').');
  await response.body?.cancel();
  console.log('Attached the evidence to ' + report.issueKey + '.');
}

async function run() {
  const { GITHUB_RUN_ID, GITHUB_RUN_ATTEMPT, GITHUB_REPOSITORY, JIRA_ISSUE_KEY } = process.env;
  if (!/^[A-Z][A-Z0-9_]{0,20}-[1-9]\d*$/.test(JIRA_ISSUE_KEY ?? '')) {
    throw new Error('Set JIRA_ISSUE_KEY to the Jira issue that will receive the report.');
  }
  const source = GITHUB_RUN_ID && GITHUB_REPOSITORY
    ? {
        runId: GITHUB_RUN_ID + '-' + (GITHUB_RUN_ATTEMPT ?? '1'),
        url: 'https://github.com/' + GITHUB_REPOSITORY + '/actions/runs/' + GITHUB_RUN_ID,
      }
    : { runId: 'cli-' + randomUUID(), url: null };
  const evidence = await collectEvidence(process.env, JIRA_ISSUE_KEY, source);
  const plan = planRollback(evidence);
  if (!plan.orders.length) {
    throw new Error(plan.reason);
  }
  for (const order of plan.orders) {
    console.log(order.id + ' — ' + order.status);
    for (const step of order.steps) console.log('  ' + step.service + ' — ' + step.check.result);
  }
  if (process.argv.includes('--publish')) await publishEvidence(evidence);
}

try {
  await run();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
