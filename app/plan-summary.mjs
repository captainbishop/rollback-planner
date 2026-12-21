import { decision, shortVersion } from './decision.mjs';

const limits = 'A pass covers the published contract for these exact versions. The responder decides and carries out the rollback.';
const service = record => record.name + ' ' + shortVersion(record);

export function summarizePlan(plan, issueKey) {
  const [only] = plan.orders.length === 1 ? plan.orders : [];
  const [label, answer, reason] = decision(plan, only ? only.steps[0].service : 'both');
  const summary = {
    ...(plan.sample ? { sample: true, note: 'Sample incident. It does not describe any issue on this Jira site.' } : { issue: issueKey }),
    status: plan.status,
    label,
    answer,
    reason,
  };
  if (!plan.orders.length) return summary;
  const recommendedFirst = [...plan.orders].sort((a, b) => Number(b.id === plan.recommendedOrder) - Number(a.id === plan.recommendedOrder));
  return {
    ...summary,
    environment: plan.environment,
    orders: recommendedFirst.map(({ id, status, steps }) => ({
      order: steps[0].versions[steps[0].service].name + (steps.length === 1 ? ' only' : ' first'),
      recommended: id === plan.recommendedOrder,
      status,
      steps: steps.map(({ service: role, versions, check }, index) => ({
        step: index + 1,
        rollBack: versions[role].name,
        runningTogether: [service(versions.consumer), service(versions.provider)],
        contractCheck: check.result,
        detail: check.statusMismatch ?? check.detail,
      })),
    })),
    capturedAt: plan.capturedAt,
    ...(plan.sample ? {} : { expiresAt: new Date(plan.expiresAt).toISOString() }),
    ciRun: plan.source.url,
    limits,
  };
}
