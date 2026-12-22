import { clockSkew, expiredPlan, identifierPattern, maxAge, unknownPlan } from './planner.mjs';

const maxServices = 12;
const maxRollbacks = 8;
const maxChecks = 200;
const mutableLabel = /^(?:latest|main|master|head|develop|dev|staging|stable|current|previous|production|prod)$/i;

const text = (value, limit) => typeof value === 'string' && value.trim() !== '' && value.length <= limit;

export function fixedVersion(value) {
  return typeof value === 'string' && /^[\w.+:@/-]{1,128}$/.test(value) && /\d/.test(value) && !mutableLabel.test(value);
}

export function httpsLink(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password;
  } catch {
    return false;
  }
}

function readServices(rows) {
  if (!Array.isArray(rows) || rows.length < 2 || rows.length > maxServices) return 'List between 2 and ' + maxServices + ' services.';
  const services = [];
  for (const row of rows) {
    const { name, current, target, database = false } = row ?? {};
    if (!text(name, 100) || services.some(service => service.name === name)) return 'Give every service a unique name.';
    if (!fixedVersion(current) || (target !== undefined && !fixedVersion(target))) {
      return 'Use a fixed version for ' + name + ', such as a release number, commit or digest.';
    }
    if (current === target) return name + ' has the same current and target version.';
    services.push({ name, current, target: target ?? null, database });
  }
  const moving = services.filter(service => service.target).length;
  if (!moving || moving > maxRollbacks) return 'Give between 1 and ' + maxRollbacks + ' services a rollback target.';
  return services;
}

function readDependencies(rows, services) {
  if (!Array.isArray(rows) || !rows.length) return 'List which services depend on each other.';
  const known = new Set(services.map(service => service.name));
  const seen = new Set();
  const dependencies = [];
  for (const row of rows) {
    const { consumer, provider } = row ?? {};
    if (!known.has(consumer) || !known.has(provider) || consumer === provider) return 'Every dependency must join two listed services.';
    const key = JSON.stringify([consumer, provider]);
    if (!seen.has(key)) dependencies.push({ consumer, provider });
    seen.add(key);
  }
  return dependencies;
}

// A database keeps its current schema during a rollback, so the planner treats it as a service that stays put.
function readDatabases(rows) {
  if (rows === undefined) return [];
  if (!Array.isArray(rows)) return 'List the databases that changed, or an empty list if none did.';
  for (const row of rows) {
    const { name, schema, usedBy, target } = row ?? {};
    if (!text(name, 100)) return 'Give every database a unique name.';
    if (!fixedVersion(schema)) return 'Give the current schema version for ' + name + ', such as a migration ID.';
    if (!Array.isArray(usedBy) || !usedBy.length) return 'List the services that use ' + name + '.';
    if (target !== undefined) return 'List ' + name + ' under services if its schema is going back too.';
  }
  return rows;
}

function checkReader(rows) {
  const records = new Map();
  for (const row of rows) {
    const key = JSON.stringify([row?.consumer, row?.consumerVersion, row?.provider, row?.providerVersion]);
    records.set(key, [...(records.get(key) ?? []), row]);
  }
  return (consumer, consumerVersion, provider, providerVersion) => {
    const found = records.get(JSON.stringify([consumer, consumerVersion, provider, providerVersion])) ?? [];
    const pair = { consumer: { name: consumer, version: consumerVersion }, provider: { name: provider, version: providerVersion } };
    const [first] = found;
    if (!first || !['pass', 'fail'].includes(first.result)) {
      return { ...pair, result: 'unknown', detail: 'There is no result for these exact versions.' };
    }
    if (found.some(row => row.result !== first.result)) {
      return { ...pair, result: 'unknown', detail: 'The results for these versions contradict each other.' };
    }
    const fallback = first.result === 'pass' ? 'The check passed.' : 'The check failed.';
    return {
      ...pair,
      result: first.result,
      detail: text(first.detail, 200) ? first.detail : fallback,
      url: httpsLink(first.url) ? first.url : null,
    };
  };
}

function findOrders(moving, checksAfter) {
  const full = (1 << moving.length) - 1;
  const best = new Map([[full, { fails: 0, unknowns: 0, passing: 1, next: null }]]);
  for (let done = full - 1; done >= 0; done--) {
    let choice = null;
    let passing = 0;
    for (let index = 0; index < moving.length; index++) {
      if (done & (1 << index)) continue;
      const checks = checksAfter(done, index);
      const fails = checks.filter(check => check.result === 'fail').length;
      const unknowns = checks.filter(check => check.result === 'unknown').length;
      const rest = best.get(done | (1 << index));
      if (!fails && !unknowns) passing += rest.passing;
      const cost = { fails: fails + rest.fails, unknowns: unknowns + rest.unknowns, next: index };
      if (!choice || cost.fails < choice.fails || (cost.fails === choice.fails && cost.unknowns < choice.unknowns)) choice = cost;
    }
    best.set(done, { ...choice, passing });
  }
  return best;
}

// A rule records a failed pairing that decides which service has to move first.
function explain(services, dependencies, check) {
  const byName = new Map(services.map(service => [service.name, service]));
  const rules = [];
  const blockers = [];
  for (const { consumer, provider } of dependencies) {
    const [left, right] = [byName.get(consumer), byName.get(provider)];
    const pair = (a, b) => check(consumer, a, provider, b);
    if (left.target && right.target) {
      const final = pair(left.target, right.target);
      const providerFirst = pair(left.current, right.target);
      const consumerFirst = pair(left.target, right.current);
      if (final.result === 'fail') blockers.push({ kind: 'targets', services: [consumer, provider], check: final });
      if (providerFirst.result === 'fail') rules.push({ before: consumer, after: provider, check: providerFirst });
      if (consumerFirst.result === 'fail') rules.push({ before: provider, after: consumer, check: consumerFirst });
    } else if (left.target || right.target) {
      const moving = left.target ? consumer : provider;
      const held = left.target ? provider : consumer;
      const result = pair(left.target ?? left.current, right.target ?? right.current);
      if (result.result === 'fail') blockers.push({ kind: 'held', services: [moving, held], database: byName.get(held).database, check: result });
    }
  }
  return { rules, blockers };
}

export function planChain(evidence, now = Date.now()) {
  const { source, environment, capturedAt } = evidence ?? {};
  if (evidence?.schema !== 3 || source?.kind !== 'ci' || typeof source.runId !== 'string' || !identifierPattern.test(source.runId)
    || !text(environment?.name, 100)) return unknownPlan('Waiting for a compatibility report from CI.');
  const captured = typeof capturedAt === 'string' ? Date.parse(capturedAt) : NaN;
  if (!Number.isFinite(captured) || new Date(captured).toISOString() !== capturedAt || captured - now > clockSkew) {
    return unknownPlan('The report capture time is invalid.');
  }
  const sourceUrl = httpsLink(source.url) ? source.url : null;
  if (now - captured >= maxAge) return expiredPlan(sourceUrl);

  const databases = readDatabases(evidence.databases);
  if (typeof databases === 'string') return unknownPlan(databases);
  if (!Array.isArray(evidence.services)) return unknownPlan('List the services in this rollback.');
  const services = readServices([
    ...evidence.services.map(row => ({ name: row?.name, current: row?.current, target: row?.target })),
    ...databases.map(({ name, schema }) => ({ name, current: schema, database: true })),
  ]);
  if (typeof services === 'string') return unknownPlan(services);
  if (evidence.dependencies !== undefined && !Array.isArray(evidence.dependencies)) return unknownPlan('List which services depend on each other.');
  const dependencies = readDependencies([
    ...(evidence.dependencies ?? []),
    ...databases.flatMap(({ name, usedBy }) => usedBy.map(consumer => ({ consumer, provider: name }))),
  ], services);
  if (typeof dependencies === 'string') return unknownPlan(dependencies);
  if (!Array.isArray(evidence.checks) || evidence.checks.length > maxChecks) return unknownPlan('The report has an invalid list of checks.');

  const check = checkReader(evidence.checks);
  const moving = services.filter(service => service.target);
  const checksAfter = (done, index) => {
    const rolledBack = done | (1 << index);
    const version = name => {
      const position = moving.findIndex(service => service.name === name);
      return position >= 0 && rolledBack & (1 << position) ? moving[position].target
        : services.find(service => service.name === name).current;
    };
    const { name } = moving[index];
    return dependencies.filter(({ consumer, provider }) => consumer === name || provider === name)
      .map(({ consumer, provider }) => check(consumer, version(consumer), provider, version(provider)));
  };

  const best = findOrders(moving, checksAfter);
  const steps = [];
  for (let done = 0; best.get(done).next !== null;) {
    const { next } = best.get(done);
    const checks = checksAfter(done, next);
    const result = checks.some(item => item.result === 'fail') ? 'fail'
      : checks.some(item => item.result === 'unknown') ? 'unknown' : 'pass';
    steps.push({ ...moving[next], result, checks });
    done |= 1 << next;
  }
  const { fails, unknowns, passing } = best.get(0);
  const status = fails ? 'conflict' : unknowns ? 'unknown' : 'verified';
  return {
    kind: 'chain',
    status,
    recommendedOrder: status === 'verified' ? 'chain' : null,
    orders: [{ id: 'chain', status, steps }],
    orderCount: { passing, total: moving.reduce((total, _, index) => total * (index + 1), 1) },
    ...explain(services, dependencies, check),
    services,
    databasesReported: evidence.databases !== undefined,
    environment: environment.name,
    capturedAt,
    expiresAt: captured + maxAge,
    source: { runId: source.runId, url: sourceUrl },
  };
}
