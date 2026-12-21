const evidenceTitles = {
  publisher: 'Report publisher required',
  missing: 'No report on this issue',
  expired: 'Report expired',
  'wrong-issue': 'Report for a different issue',
  read: 'Could not read the report',
};

export const shortVersion = record => record.version.replace(/^sha256:/, '').slice(0, 12);

export function decision(plan, selected) {
  if (!plan.orders.length) return ['Evidence required', evidenceTitles[plan.problem] ?? 'Rollback order unknown', plan.reason];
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
