import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fixedVersion, planChain } from '../app/chain-planner.mjs';
import { databaseNote, decision } from '../app/decision.mjs';
import { planComment } from '../app/issue-comment.mjs';
import { parseReportUpload } from '../app/jira-evidence.mjs';
import { servicesReport } from '../app/sample-services-report.mjs';
import { reportFromResults } from '../integration/ci-results.mjs';

const now = Date.now();
const service = (name, moving = true) => ({ name, current: name + '-2', ...(moving && { target: name + '-1' }) });
const check = (consumer, consumerVersion, provider, providerVersion, result) => ({
  consumer, consumerVersion: consumer + '-' + consumerVersion, provider, providerVersion: provider + '-' + providerVersion, result,
});

function assess(services, dependencies, checks) {
  const results = { environment: 'production', services, dependencies: dependencies.map(([consumer, provider]) => ({ consumer, provider })), checks };
  return planChain(reportFromResults(results, 'OPS-42', { runId: 'run-1', url: null }, new Date(now)), now);
}

function permutations(items) {
  return items.length < 2 ? [items] : items.flatMap((item, index) => permutations(items.toSpliced(index, 1)).map(rest => [item, ...rest]));
}

function passes(order, dependencies, checks) {
  const versions = new Map(order.map(name => [name, name + '-2']));
  return order.every(name => {
    versions.set(name, name + '-1');
    return dependencies.filter(pair => pair.includes(name)).every(([consumer, provider]) => checks.some(item => item.result === 'pass'
      && item.consumer === consumer && item.consumerVersion === versions.get(consumer)
      && item.provider === provider && item.providerVersion === versions.get(provider)));
  });
}

test('the planner agrees with a search of every order', () => {
  const names = ['A', 'B', 'C', 'D'];
  const dependencies = [['A', 'B'], ['B', 'C'], ['A', 'D'], ['D', 'C']];
  let verified = 0;
  for (let seed = 1; seed <= 400; seed++) {
    let state = seed * 2654435761 % 4294967296;
    const random = () => (state = (state * 1664525 + 1013904223) % 4294967296) / 4294967296;
    const checks = dependencies.flatMap(([a, b]) => [[1, 2], [2, 1], [1, 1]].map(([x, y]) => (
      check(a, x, b, y, random() < 0.72 ? 'pass' : random() < 0.6 ? 'fail' : 'unknown'))));
    const plan = assess(names.map(name => service(name)), dependencies, checks);
    const passing = permutations(names).filter(order => passes(order, dependencies, checks));
    assert.equal(plan.orderCount.passing, passing.length, 'seed ' + seed);
    assert.equal(plan.orderCount.total, 24);
    assert.equal(plan.status === 'verified', passing.length > 0, 'seed ' + seed);
    if (passing.length) {
      verified++;
      assert.ok(passing.some(order => order.join() === plan.orders[0].steps.map(step => step.name).join()), 'seed ' + seed);
    }
  }
  assert.ok(verified > 20 && verified < 400);
});

test('a service that stays put can block the rollback', () => {
  const plan = assess([service('Billing', false), service('Orders')], [['Billing', 'Orders']], [check('Billing', 2, 'Orders', 1, 'fail')]);
  assert.equal(plan.status, 'conflict');
  assert.equal(plan.recommendedOrder, null);
  assert.equal(plan.blockers[0].kind, 'held');
  assert.match(decision(plan)[2], /Billing isn't being rolled back/);
});

test('services that each need to go before the other have no order', () => {
  const plan = assess([service('A'), service('B')], [['A', 'B']], [
    check('A', 1, 'B', 2, 'fail'), check('A', 2, 'B', 1, 'fail'), check('A', 1, 'B', 1, 'pass')]);
  assert.equal(plan.status, 'conflict');
  assert.equal(plan.rules.length, 2);
  assert.match(decision(plan)[2], /switch them together/);
});

test('missing or contradictory results never produce a recommendation', () => {
  const missing = assess([service('A'), service('B')], [['A', 'B']], [check('A', 1, 'B', 1, 'pass')]);
  assert.equal(missing.status, 'unknown');
  assert.equal(missing.recommendedOrder, null);
  assert.match(decision(missing)[2], /A with B/);

  const contradictory = assess([service('A'), service('B')], [['A', 'B']], [
    check('A', 1, 'B', 2, 'pass'), check('A', 1, 'B', 2, 'fail'), check('A', 2, 'B', 1, 'fail'), check('A', 1, 'B', 1, 'pass')]);
  assert.equal(contradictory.status, 'unknown');
});

test('a report needs fixed versions and declared dependencies', () => {
  for (const label of ['latest', 'main', 'production', '', undefined]) assert.equal(fixedVersion(label), false);
  for (const version of ['2.4.0', 'v2.4.0', 'release-91', 'a'.repeat(39) + '1']) assert.equal(fixedVersion(version), true);
  assert.throws(() => assess([service('A'), service('B')], [], []), /depend on each other/);
  assert.throws(() => assess([service('A'), { name: 'B', current: '2', target: 'latest' }], [['A', 'B']], []), /fixed version for B/);
});

test('three running services have one order that passes', () => {
  const plan = planChain(servicesReport, Date.parse(servicesReport.capturedAt));
  assert.deepEqual(plan.orders[0].steps.map(step => step.name), ['Deploy Gate', 'Release Review', 'Open Policy Agent']);
  assert.deepEqual(plan.orderCount, { passing: 1, total: 6 });
  assert.equal(planChain(servicesReport, plan.expiresAt).problem, 'expired');
  assert.match(parseReportUpload(JSON.stringify(servicesReport), 'OPS-42', Date.parse(servicesReport.capturedAt)).error, /different issue/);
});

test('the issue comment states the order and marks samples', () => {
  const plan = planChain(servicesReport, Date.parse(servicesReport.capturedAt));
  const comment = JSON.stringify(planComment(plan, 'OPS-42'));
  assert.match(comment, /Recommended order: Deploy Gate first/);
  assert.match(comment, /Why the order matters/);
  assert.match(comment, /expected 403 but was 202/);
  assert.doesNotMatch(comment, /Sample incident/);
  assert.match(JSON.stringify(planComment({ ...plan, sample: true })), /Sample incident/);
});

test('an old version that cannot use the current schema gets no order', () => {
  const report = (databases, checks) => planChain(reportFromResults({
    environment: 'production', services: [service('Billing')], databases,
    checks: checks.map(([version, result]) => ({ consumer: 'Billing', consumerVersion: 'Billing-' + version, provider: 'Orders database', providerVersion: 'schema-42', result, detail: 'full_name is missing' })),
  }, 'OPS-42', { runId: 'run-1', url: null }, new Date(now)), now);
  const database = { name: 'Orders database', schema: 'schema-42', usedBy: ['Billing'] };

  const blocked = report([database], [[1, 'fail']]);
  assert.equal(blocked.recommendedOrder, null);
  assert.match(decision(blocked)[2], /older Billing doesn't work with the current Orders database schema: full_name is missing/);
  assert.match(decision(report([database], []))[2], /missing version pairs.*Billing with Orders database/);
  const compatible = report([database], [[1, 'pass']]);
  assert.equal(compatible.recommendedOrder, 'chain');
  assert.equal(databaseNote(compatible), null);

  assert.throws(() => report([{ ...database, schema: 'latest' }], []), /schema version for Orders database/);
  assert.throws(() => report([{ ...database, usedBy: [] }], []), /services that use Orders database/);
  assert.throws(() => report([{ ...database, usedBy: ['Payments'] }], []), /two listed services/);
  assert.throws(() => report({}, []), /empty list if none did/);
});

test('a plan warns when the report leaves out databases', () => {
  const at = Date.parse(servicesReport.capturedAt);
  const plan = planChain(servicesReport, at);
  assert.equal(plan.status, 'verified');
  assert.match(databaseNote(plan), /check that the older versions work with its current schema/);
  assert.match(JSON.stringify(planComment(plan, 'OPS-42')), /doesn't say whether a database changed/);
  assert.equal(databaseNote({ ...plan, sample: true }), null);
  assert.equal(databaseNote(planChain({ ...servicesReport, databases: [] }, at)), null);
});
