import { recordArchive } from './record-archive.mjs';
import { httpStatusMismatch } from './pact-verification.mjs';

const orderOfRoles = ['provider', 'consumer'];
export const maxAge = 30 * 60 * 1000;
export const clockSkew = 60 * 1000;
export const identifierPattern = /^[a-zA-Z0-9_.:-]{1,128}$/;
const runUrlPattern = /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/actions\/runs\/\d+$/;

export function immutableVersion(value) {
  return typeof value === 'string' && /^(?:[a-f0-9]{40}|[a-f0-9]{64}|sha256:[a-f0-9]{64})$/i.test(value);
}

export function unknownPlan(reason, problem) {
  return { status: 'unknown', reason, problem, recommendedOrder: null, orders: [] };
}

export function expiredPlan(sourceUrl) {
  return {
    ...unknownPlan('The evidence has expired. Collect a fresh report.', 'expired'),
    source: { url: sourceUrl },
  };
}

export function brokerLink(value, origin) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.origin === origin && !url.username && !url.password
      && !url.hash && !url.search;
  } catch {
    return false;
  }
}

function getDeployments(rows, origin, targetRoles) {
  if (!Array.isArray(rows) || rows.length !== 2 + targetRoles.length) return null;
  const result = {};
  for (const service of orderOfRoles) {
    result[service] = {};
    const states = targetRoles.includes(service) ? ['current', 'target'] : ['current'];
    for (const role of states) {
      const matches = rows.filter(row => row?.service === service && row?.role === role);
      if (matches.length !== 1) return null;
      const { name, version, id, url } = matches[0];
      if (typeof name !== 'string' || !name.trim() || name.length > 100
        || !immutableVersion(version) || typeof id !== 'string' || !identifierPattern.test(id)
        || !brokerLink(url, origin)) return null;
      result[service][role] = { name, version, id, url };
    }
    const { current, target } = result[service];
    if (target && (current.name !== target.name || current.version === target.version)) return null;
  }
  if (result.provider.current.name === result.consumer.current.name
    || new Set(rows.map(row => row.id)).size !== rows.length) return null;
  return result;
}

function getCheck(checks, versions, origin, captured) {
  const matches = checks.filter(check => check?.consumer === versions.consumer.version
    && check.provider === versions.provider.version);
  const [first] = matches;
  if (!first || first.result === 'unknown') {
    return { result: 'unknown', detail: 'Pact Broker has no conclusive verification for these exact versions.' };
  }
  const { result, url, verifiedAt } = first;
  const timestamp = typeof verifiedAt === 'string' ? Date.parse(verifiedAt) : NaN;
  if (!['pass', 'fail'].includes(result) || !brokerLink(url, origin)
    || !Number.isFinite(timestamp) || timestamp - captured > clockSkew
    || matches.some(check => check.result !== result || check.url !== url || check.verifiedAt !== verifiedAt)) {
    return { result: 'unknown', detail: 'The verification records for this pair are invalid or contradictory.' };
  }
  const detail = result === 'pass' ? 'The published contract verification passed.' : 'The published contract verification failed.';
  const check = { result, url, verifiedAt, detail };
  const statusMismatch = result === 'fail' && httpStatusMismatch(first.statusMismatch);
  if (statusMismatch && matches.every(item => item.statusMismatch === statusMismatch)) check.statusMismatch = statusMismatch;
  return check;
}

function statusForSteps(steps) {
  if (steps.some(step => step.check.result === 'fail')) return 'conflict';
  if (steps.some(step => step.check.result === 'unknown')) return 'unknown';
  return 'verified';
}

export function selectRollbackScope(plan, scope, now = Date.now()) {
  if (!plan.orders.length) return plan;
  if (now >= plan.expiresAt) return expiredPlan(plan.source.url);
  if (plan.kind === 'chain') return plan;
  if (scope === 'both') return plan.orders.length === 2 ? plan : unknownPlan('This report covers just one rollback target.');
  const order = plan.orders.find(candidate => candidate.steps[0]?.service === scope);
  if (!order) return unknownPlan('No rollback evidence is available for this service.');
  if (order.steps.length === 1) return plan;
  const steps = [order.steps[0]];
  const status = statusForSteps(steps);
  return { ...plan, status, recommendedOrder: null, orders: [{ id: scope + '-only', status, steps }] };
}

function evaluateOrder(first, deployments, checks, origin, captured) {
  const second = first === 'provider' ? 'consumer' : 'provider';
  const intermediate = { provider: deployments.provider.current, consumer: deployments.consumer.current };
  intermediate[first] = deployments[first].target;
  const steps = [
    { service: first, versions: intermediate, check: getCheck(checks, intermediate, origin, captured) },
  ];
  if (deployments[second].target) {
    const final = { provider: deployments.provider.target, consumer: deployments.consumer.target };
    steps.push({ service: second, versions: final, check: getCheck(checks, final, origin, captured) });
  }
  return { id: first + (steps.length === 1 ? '-only' : '-first'), status: statusForSteps(steps), steps };
}

export function planRollback(evidence, now = Date.now()) {
  const origin = evidence?.source?.origin;
  if (evidence?.schema !== 2 || evidence.source?.kind !== 'pact-broker'
    || typeof origin !== 'string' || !brokerLink(origin, origin)
    || typeof evidence.source.runId !== 'string' || !identifierPattern.test(evidence.source.runId)
    || typeof evidence.environment?.name !== 'string' || !evidence.environment.name.trim()
    || evidence.environment.name.length > 100) {
    return unknownPlan('Waiting for a Pact Broker deployment and contract verification report.');
  }

  if (typeof evidence.capturedAt !== 'string') return unknownPlan('The report capture time is invalid.');
  const captured = Date.parse(evidence.capturedAt);
  if (!Number.isFinite(captured) || new Date(captured).toISOString() !== evidence.capturedAt
    || captured - now > clockSkew) return unknownPlan('The report capture time is invalid.');
  const url = evidence.source.url;
  const sourceUrl = typeof url === 'string' && runUrlPattern.test(url) ? url : null;
  if (now - captured >= maxAge) return expiredPlan(sourceUrl);

  const scope = evidence.scope === undefined ? 'both' : evidence.scope;
  if (!['both', ...orderOfRoles].includes(scope)) return unknownPlan('The report does not specify a valid rollback scope.');
  const targetRoles = scope === 'both' ? orderOfRoles : [scope];
  const deployments = getDeployments(evidence.deployments, origin, targetRoles);
  if (!deployments || !Array.isArray(evidence.checks) || evidence.checks.length > 16) {
    return unknownPlan('The report has incomplete or invalid deployment records.');
  }
  const orders = targetRoles.map(first => evaluateOrder(first, deployments, evidence.checks, origin, captured));
  const verified = orders.filter(order => order.status === 'verified');
  const status = verified.length ? 'verified'
    : orders.some(order => order.status === 'unknown') ? 'unknown' : 'conflict';
  return {
    status,
    recommendedOrder: orders.length === 2 && verified.length === 1 ? verified[0].id : null,
    deployments,
    environment: evidence.environment.name,
    capturedAt: evidence.capturedAt,
    expiresAt: captured + maxAge,
    source: {
      runId: evidence.source.runId,
      url: sourceUrl,
      archive: recordArchive(evidence, deployments, orders),
    },
    orders,
  };
}
