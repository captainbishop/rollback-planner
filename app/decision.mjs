const evidenceTitles = {
  publisher: 'Report publisher required',
  missing: 'No report on this issue',
  expired: 'Report expired',
  'wrong-issue': 'Report for a different issue',
  read: 'Could not read the report',
};

export const shortLabel = version => /^(?:sha256:)?[a-f0-9]{40,64}$/i.test(version) ? version.replace(/^sha256:/, '').slice(0, 12) : version;
export const shortVersion = record => shortLabel(record.version);

const list = names => names.length < 2 ? names.join('') : names.slice(0, -1).join(', ') + ' and ' + names.at(-1);

export function databaseNote(plan) {
  if (plan.sample || plan.databasesReported || plan.status !== 'verified') return null;
  return "This report doesn't say whether a database changed. If one did, check that the older versions work with its current schema before you roll back.";
}

export function blockerText({ kind, services: [first, second], database, check }) {
  if (database) return 'The older ' + first + " doesn't work with the current " + second + ' schema: ' + check.detail;
  return kind === 'held'
    ? second + " isn't being rolled back, and it fails with the " + first + ' target: ' + check.detail
    : 'The ' + first + ' and ' + second + ' targets fail together: ' + check.detail;
}

export function ruleText({ after, check }) {
  const [older, newer] = after === check.provider.name ? [check.provider, check.consumer] : [check.consumer, check.provider];
  return 'If ' + older.name + ' goes first, its older version runs with the current ' + newer.name + ': ' + check.detail;
}

function chainDecision(plan) {
  const { steps } = plan.orders[0];
  const names = steps.map(step => step.name);
  const { passing, total } = plan.orderCount;
  if (plan.status === 'verified') {
    if (names.length === 1) return [names[0] + ' only', 'Compatibility checks passed', 'The target works with every service it connects to in this report.'];
    const rest = names.slice(1);
    const after = 'Then roll back ' + (rest.length === 1 ? rest[0] : rest.slice(0, -1).join(', ') + ', then ' + rest.at(-1)) + '. ';
    if (passing === total) return ['Compatibility assessment', 'Any order passed', 'All ' + total + ' possible orders pass every check. The steps below show one of them.'];
    return ['Recommended order', names[0] + ' first', after + passing + ' of ' + total + ' possible orders ' + (passing === 1 ? 'passes' : 'pass') + ' every check.'];
  }
  if (plan.status === 'conflict') {
    const [blocker] = plan.blockers;
    const reason = blocker ? blockerText(blocker) + '. Choose a different target.'
      : 'Some services each need to go before the other. Choose different targets, or plan to switch them together.';
    return ['Compatibility assessment', names.length === 1 ? 'Compatibility check failed' : 'Every order has a conflict', reason];
  }
  const missing = [...new Set(steps.flatMap(step => step.checks).filter(check => check.result === 'unknown')
    .map(check => check.consumer.name + ' with ' + check.provider.name))];
  return ['Compatibility assessment', 'No order verified', 'Test the missing version pairs and collect a fresh report: ' + list(missing) + '.'];
}

export function decision(plan, selected) {
  if (!plan.orders.length) return ['Evidence required', evidenceTitles[plan.problem] ?? 'Rollback order unknown', plan.reason];
  if (plan.kind === 'chain') return chainDecision(plan);
  if (selected !== 'both') {
    const { service, versions, check } = plan.orders[0].steps[0];
    const held = versions[service === 'consumer' ? 'provider' : 'consumer'];
    const outcomes = { verified: 'Contract check passed', conflict: 'Contract check failed', unknown: 'Contract check unknown' };
    const pairing = held.name + ' stays on ' + shortVersion(held) + '.';
    const explanation = check.result === 'unknown'
      ? pairing + ' Verify this version pair in Pact and collect a fresh report.'
      : pairing;
    return [versions[service].name + ' only', outcomes[plan.status], explanation];
  }
  if (plan.recommendedOrder) {
    const recommended = plan.orders.find(order => order.id === plan.recommendedOrder);
    const step = recommended.steps[0];
    const alternative = plan.orders.find(order => order !== recommended);
    const blockingResult = alternative.status === 'conflict' ? 'fail' : 'unknown';
    const index = alternative.steps.findIndex(item => item.check.result === blockingResult);
    const knownFailure = blockingResult === 'fail';
    const mismatch = alternative.steps[index]?.check.statusMismatch;
    const outcome = knownFailure ? ' failed' : ' has no conclusive result';
    const detail = mismatch ? ' (' + mismatch + ')' : '';
    return [knownFailure ? 'Recommended order' : 'Only verified order', step.versions[step.service].name + ' first',
      'In the reverse order, step ' + (index + 1) + outcome + detail + '.'];
  }
  if (plan.status === 'verified') return ['Contract assessment', 'Either order passed', 'Both sequences passed the contract checks for these versions.'];
  if (plan.status === 'conflict') {
    const targetsConflict = plan.orders[0].steps[1].check.result === 'fail';
    const explanation = targetsConflict
      ? 'The target versions fail together. Choose different targets and collect a fresh report.'
      : 'Each order fails at its first step. Open the step evidence to see which versions conflict.';
    return ['Contract assessment', 'Both orders have a conflict', explanation];
  }
  return ['Contract assessment', 'No order verified', 'Review the unknown steps, verify their version pairs in Pact, and collect a fresh report.'];
}
