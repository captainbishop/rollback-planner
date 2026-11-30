import { brokerLink, immutableVersion } from '../app/planner.mjs';
import { matchesVerification, verificationStatusMismatch } from '../app/pact-verification.mjs';

const roles = ['consumer', 'provider'];

function configuration(env) {
  const base = new URL(env.PACT_BROKER_URL ?? 'https://missing.invalid');
  const token = env.PACT_BROKER_TOKEN;
  const environmentId = env.PACT_ENVIRONMENT_ID;
  const services = {
    consumer: { name: env.PACT_CONSUMER, target: env.PACT_CONSUMER_TARGET ?? '' },
    provider: { name: env.PACT_PROVIDER, target: env.PACT_PROVIDER_TARGET ?? '' },
  };
  if (!env.PACT_BROKER_URL || base.protocol !== 'https:' || base.username || base.password || base.search || base.hash
    || !token || /[\r\n]/.test(token)
    || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(environmentId ?? '')
    || services.consumer.name === services.provider.name
    || roles.some(role => !/^[A-Za-z0-9][A-Za-z0-9 ._:/-]{0,99}$/.test(services[role].name ?? ''))) {
    throw new Error('Configure the Pact Broker URL and token, environment ID and service names.');
  }
  const targets = roles.map(role => services[role].target).filter(target => target !== '');
  if (!targets.length || !targets.every(immutableVersion)) {
    throw new Error('Supply one or two immutable rollback target versions.');
  }
  return { base, token, environmentId, services };
}

function makeClient(base, token) {
  const root = base.href.replace(/\/$/, '');
  async function read(url, timeout) {
    const response = await fetch(url, {
      headers: { Accept: 'application/hal+json, application/json', Authorization: 'Bearer ' + token },
      redirect: 'error',
      signal: AbortSignal.timeout(timeout),
    });
    if (!response.ok) throw new Error('Pact Broker rejected an evidence request (HTTP ' + response.status + ').');
    return response.json();
  }
  return {
    get(path, query) {
      const url = new URL(root + path);
      if (query) url.search = query.toString();
      return read(url, 15_000);
    },
    async getVerification(url) {
      if (brokerLink(url, base.origin)) return read(url, 5_000);
    },
  };
}

function deployment(row, role, state, name, origin) {
  const version = row?._embedded?.version?.number;
  const id = row?.uuid;
  const url = row?._links?.self?.href;
  if (row?._embedded?.pacticipant?.name !== name || !immutableVersion(version)
    || typeof id !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(id)
    || !brokerLink(url, origin)) {
    throw new Error('Pact Broker did not return a verifiable deployment record for ' + name + '.');
  }
  return { service: role, role: state, name, version, id, url };
}

function deploymentRows(body) {
  const rows = body?._embedded?.deployedVersions;
  if (!Array.isArray(rows)) throw new Error('Pact Broker did not return deployment history.');
  return rows;
}

async function previousDeployment(get, environmentId, role, service, origin, instance) {
  const path = '/pacticipants/' + encodeURIComponent(service.name) + '/versions/'
    + encodeURIComponent(service.target) + '/deployed-versions/environment/' + environmentId;
  const rows = deploymentRows(await get(path));
  const history = rows.filter(row => row?.currentlyDeployed === false
    && (row.applicationInstance ?? '') === instance
    && Number.isFinite(Date.parse(row.undeployedAt)));
  const previous = history.sort((a, b) => Date.parse(b.undeployedAt) - Date.parse(a.undeployedAt))[0];
  if (!previous || typeof previous.uuid !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(previous.uuid)) {
    throw new Error('No previous deployment of the requested ' + service.name + ' version in this environment.');
  }
  const record = await get('/deployed-versions/' + previous.uuid);
  if (record?.uuid !== previous.uuid || record.currentlyDeployed !== false
    || record._embedded?.environment?.uuid !== environmentId
    || record._embedded?.version?.number !== service.target
    || (record.applicationInstance ?? '') !== instance) {
    throw new Error('Pact Broker could not confirm the previous deployment for ' + service.name + '.');
  }
  return deployment(record, role, 'target', service.name, origin);
}

async function verifyPair(client, consumer, provider, origin) {
  const query = new URLSearchParams({ latestby: 'cvpv' });
  for (const item of [consumer, provider]) {
    query.append('q[][pacticipant]', item.name);
    query.append('q[][version]', item.version);
  }
  const body = await client.get('/matrix', query);
  const rows = Array.isArray(body?.matrix) ? body.matrix.filter(row => !row.ignored
    && row.consumer?.name === consumer.name && row.consumer.version?.number === consumer.version
    && row.provider?.name === provider.name && row.provider.version?.number === provider.version) : [];
  const check = { consumer: consumer.version, provider: provider.version, result: 'unknown' };
  const result = rows[0]?.verificationResult;
  const url = result?._links?.self?.href;
  if (rows.length !== 1 || typeof result?.success !== 'boolean'
    || body.summary?.deployable !== result.success || !brokerLink(url, origin)
    || !Number.isFinite(Date.parse(result.verifiedAt))) return check;
  const verified = { ...check, result: result.success ? 'pass' : 'fail', url, verifiedAt: result.verifiedAt };
  if (result.success) return verified;

  const record = await client.getVerification(url).catch(() => undefined);
  if (matchesVerification(record, provider, verified)) {
    const statusMismatch = verificationStatusMismatch(record);
    if (statusMismatch) verified.statusMismatch = statusMismatch;
  }
  return verified;
}

export async function collectEvidence(env, issueKey, run) {
  const { base, token, environmentId, services } = configuration(env);
  const client = makeClient(base, token);
  const { get } = client;
  const environmentPath = '/environments/' + environmentId;
  const meta = await get(environmentPath);
  if (meta?.uuid !== environmentId || typeof meta.name !== 'string') {
    throw new Error('The configured Pact Broker environment could not be confirmed.');
  }
  const currentPath = environmentPath + '/deployed-versions/currently-deployed';
  const readCurrent = async role => {
    const name = services[role].name;
    const rows = deploymentRows(await get(currentPath, new URLSearchParams({ pacticipant: name })));
    if (rows.length !== 1 || rows[0].currentlyDeployed !== true) {
      throw new Error('Expected one current deployment of ' + name + ' in the configured environment.');
    }
    return {
      ...deployment(rows[0], role, 'current', name, base.origin),
      instance: rows[0].applicationInstance ?? '',
    };
  };
  const current = await Promise.all(roles.map(readCurrent));
  const [consumer, provider] = current;
  const targets = await Promise.all(current.map(item => {
    const service = services[item.service];
    return service.target ? previousDeployment(get, environmentId, item.service, service, base.origin, item.instance) : null;
  }));
  const [oldConsumer, oldProvider] = targets;
  const scope = oldConsumer && oldProvider ? 'both' : oldConsumer ? 'consumer' : 'provider';
  const pairs = [[consumer, oldProvider], [oldConsumer, provider], [oldConsumer, oldProvider]];
  const checks = await Promise.all(pairs.filter(pair => pair.every(Boolean))
    .map(([consumerVersion, providerVersion]) => verifyPair(client, consumerVersion, providerVersion, base.origin)));
  const final = await Promise.all(roles.map(readCurrent));
  for (const [index, item] of current.entries()) {
    if (item.id !== final[index].id || item.version !== final[index].version) {
      throw new Error('The deployment changed during verification. Collect a new report.');
    }
  }
  return {
    schema: 2,
    issueKey,
    scope,
    environment: { id: environmentId, name: meta.name },
    capturedAt: new Date().toISOString(),
    source: { kind: 'pact-broker', origin: base.origin, ...run },
    deployments: [...current, ...targets.filter(Boolean)],
    checks,
  };
}
