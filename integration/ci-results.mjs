import { planChain } from '../app/chain-planner.mjs';

export function reportFromResults(results, issueKey, run, now = new Date()) {
  const report = {
    schema: 3,
    issueKey,
    environment: { name: results?.environment },
    capturedAt: now.toISOString(),
    source: { kind: 'ci', ...run },
    services: results?.services,
    dependencies: results?.dependencies,
    databases: results?.databases,
    checks: results?.checks,
  };
  const plan = planChain(report, now.getTime());
  if (!plan.orders.length) throw new Error(plan.reason);
  return report;
}
