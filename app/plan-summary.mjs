import { blockerText, databaseNote, decision, ruleText, shortLabel, shortVersion } from './decision.mjs';

const limits = 'A pass covers the recorded checks for these exact versions. The responder decides and carries out the rollback.';
const service = record => record.name + ' ' + shortVersion(record);

function chainDetails(plan) {
  return {
    environment: plan.environment,
    orders: plan.orders.map(({ status, steps }) => ({
      order: steps.map(step => step.name).join(', then '),
      recommended: status === 'verified',
      status,
      steps: steps.map((step, index) => ({
        step: index + 1,
        rollBack: step.name,
        from: shortLabel(step.current),
        to: shortLabel(step.target),
        result: step.result,
        checks: step.checks.map(({ consumer, provider, result, detail }) => ({
          runningTogether: [service(consumer), service(provider)], result, detail,
        })),
      })),
    })),
    possibleOrders: plan.orderCount,
    whyThisOrder: plan.rules.map(ruleText),
    blockedBy: plan.blockers.map(blockerText),
    unchanged: plan.services.filter(item => !item.target).map(item => item.name),
  };
}

export function summarizePlan(plan, issueKey) {
  const [only] = plan.kind !== 'chain' && plan.orders.length === 1 ? plan.orders : [];
  const [label, answer, reason] = decision(plan, only ? only.steps[0].service : 'both');
  const summary = {
    ...(plan.sample ? { sample: true, note: 'Sample incident. It does not describe any issue on this Jira site.' } : { issue: issueKey }),
    status: plan.status,
    label,
    answer,
    reason: [reason, databaseNote(plan)].filter(Boolean).join(' '),
  };
  if (!plan.orders.length) return summary;
  if (plan.kind === 'chain') {
    return {
      ...summary,
      ...chainDetails(plan),
      capturedAt: plan.capturedAt,
      ...(plan.sample ? {} : { expiresAt: new Date(plan.expiresAt).toISOString() }),
      ciRun: plan.source.url,
      limits,
    };
  }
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
