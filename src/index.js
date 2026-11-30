import api, { route } from '@forge/api';
import { kvs } from '@forge/kvs';
import resolverPackage from '@forge/resolver';
import { loadIssuePlan, parseReportUpload } from '../app/jira-evidence.mjs';
import { unknownPlan } from '../app/planner.mjs';

const Resolver = resolverPackage.default ?? resolverPackage;
const resolver = new Resolver();
const publisherKey = 'trusted-ci-account-id';

function issueContext(context) {
  const id = String(context?.extension?.issue?.id ?? '');
  const key = context?.extension?.issue?.key;
  if (/^\d{1,32}$/.test(id) && typeof key === 'string') return { id, key };
}

async function readPublisher() {
  return (await kvs.get(publisherKey)) ?? process.env.TRUSTED_CI_ACCOUNT_ID?.trim();
}

async function canManagePublisher() {
  const response = await api.asUser().requestJira(route`/rest/api/3/mypermissions?permissions=ADMINISTER`);
  if (!response.ok) return false;
  const permissions = (await response.json()).permissions;
  return permissions?.ADMINISTER?.havePermission === true;
}

resolver.define('getPublisher', async ({ context }) => {
  if (!await canManagePublisher()) return { error: 'Jira administrator access is required.' };
  return { accountId: await readPublisher(), currentAccountId: context.accountId };
});

resolver.define('setPublisher', async ({ payload }) => {
  if (!await canManagePublisher()) return { error: 'Jira administrator access is required.' };
  const accountId = typeof payload?.accountId === 'string' ? payload.accountId.trim() : '';
  if (!/^[a-zA-Z0-9:_-]{1,128}$/.test(accountId)) return { error: 'Enter a valid Jira account ID.' };
  await kvs.set(publisherKey, accountId);
  return { accountId };
});

resolver.define('getPlan', async ({ context }) => {
  const issue = issueContext(context);
  if (!issue) return unknownPlan('Open Rollback Planner from a Jira issue.');

  let trustedAccountId;
  try {
    trustedAccountId = await readPublisher();
  } catch {
    return unknownPlan('Jira could not read the Rollback Planner settings. Reload to retry.', 'read');
  }

  let issueVisible = false;
  const plan = await loadIssuePlan({
    issueKey: issue.key,
    trustedAccountId,
    readAttachments: async () => {
      const response = await api.asUser().requestJira(route`/rest/api/3/issue/${issue.id}?fields=attachment`);
      if (!response.ok) throw new Error('Issue unavailable');
      const attachments = (await response.json()).fields?.attachment;
      issueVisible = true;
      return attachments;
    },
    readEvidence: async id => {
      const response = await api.asUser().requestJira(route`/rest/api/3/attachment/content/${id}?redirect=false`);
      if (!response.ok) throw new Error('Evidence unavailable');
      return response.json();
    },
    readUpload: () => kvs.get(`issue-report:${issue.id}:${trustedAccountId}`),
  });
  return { ...plan, canUpload: issueVisible && context.accountId === trustedAccountId };
});

resolver.define('uploadReport', async ({ context, payload }) => {
  const issue = issueContext(context);
  if (!issue) return { error: 'Open Rollback Planner from a Jira issue.' };
  const publisher = await readPublisher();
  if (!publisher || context.accountId !== publisher) return { error: 'Only the configured publisher can upload reports.' };

  const jira = api.asUser();
  const [access, permission] = await Promise.all([
    jira.requestJira(route`/rest/api/3/issue/${issue.id}?fields=attachment`),
    jira.requestJira(route`/rest/api/3/mypermissions?issueId=${issue.id}&permissions=CREATE_ATTACHMENTS`),
  ]);
  if (!access.ok || !permission.ok || (await permission.json()).permissions?.CREATE_ATTACHMENTS?.havePermission !== true) {
    return { error: 'Jira attachment permission is required for this issue.' };
  }

  const now = Date.now();
  const { report, error } = parseReportUpload(payload?.contents, issue.key, now);
  if (error) return { error };
  await kvs.set(`issue-report:${issue.id}:${publisher}`, { publisher, uploadedAt: new Date(now).toISOString(), report }, {
    ttl: { value: 1, unit: 'HOURS' },
  });
  return {};
});

export const handler = resolver.getDefinitions();
