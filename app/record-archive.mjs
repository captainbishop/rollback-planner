// Earlier validation reports shipped the records beside the report, without an archive marker.
function legacyArchive(evidence) {
  return evidence.source.origin === 'https://127.0.0.1:19443'
    && evidence.environment.name === 'rollback-planner-integration'
    && (evidence.source.runId.startsWith('local-pact-') || /^\d+-\d+$/.test(evidence.source.runId));
}

export function recordArchive(evidence, deployments, orders) {
  if (evidence.source.archive !== 'pact-records-v1' && !legacyArchive(evidence)) return null;
  const archive = {};
  const copies = evidence.records;
  if (!copies || typeof copies !== 'object' || Array.isArray(copies)) return archive;

  const identities = new Map();
  function include(url, id, doc, matches) {
    if (identities.has(url) && identities.get(url) !== id) matches = false;
    if (!matches || !withinDepth(doc)) {
      identities.set(url, null);
      delete archive[url];
      return;
    }
    identities.set(url, id);
    archive[url] = doc;
  }
  for (const service of Object.values(deployments)) {
    for (const [role, deployment] of Object.entries(service)) {
      const doc = copies[deployment.url];
      include(deployment.url, 'deployment/' + deployment.id, doc,
        doc?.uuid === deployment.id && doc.currentlyDeployed === (role === 'current')
        && typeof evidence.environment.id === 'string' && Boolean(evidence.environment.id)
        && doc._embedded?.environment?.uuid === evidence.environment.id
        && doc._embedded?.pacticipant?.name === deployment.name
        && doc._embedded?.version?.number === deployment.version);
    }
  }
  for (const { steps } of orders) {
    for (const { check, versions } of steps) {
      if (!check.url) continue;
      const doc = copies[check.url];
      include(check.url, 'check/' + versions.consumer.version + '/' + versions.provider.version, doc,
        doc?.providerName === versions.provider.name && doc.providerApplicationVersion === versions.provider.version
        && doc.success === (check.result === 'pass') && typeof doc.verificationDate === 'string'
        && Date.parse(doc.verificationDate) === Date.parse(check.verifiedAt) && sameVerification(doc, check.url));
    }
  }
  return archive;
}

function withinDepth(value, depth = 0) {
  if (!value || typeof value !== 'object') return true;
  return depth < 24 && Object.values(value).every(child => withinDepth(child, depth + 1));
}

function sameVerification(doc, url) {
  // Some brokers return a canonical self link without the consumer-version metadata segment.
  const originalPath = new URL(url).pathname;
  const canonicalPath = originalPath.replace(/\/metadata\/[^/]+(?=\/verification-results\/)/, '');
  try {
    const path = new URL(doc._links?.self?.href).pathname;
    return path === originalPath || path === canonicalPath;
  } catch {
    return false;
  }
}

export async function archiveRecordPath(url) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(url));
  const hex = Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('');
  return 'records/' + hex + '.json';
}
