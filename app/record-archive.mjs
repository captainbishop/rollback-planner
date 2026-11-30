import { matchesVerification } from './pact-verification.mjs';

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
        matchesVerification(doc, versions.provider, check));
    }
  }
  return archive;
}

function withinDepth(value, depth = 0) {
  if (!value || typeof value !== 'object') return true;
  return depth < 24 && Object.values(value).every(child => withinDepth(child, depth + 1));
}

export async function archiveRecordPath(url) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(url));
  const hex = Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('');
  return 'records/' + hex + '.json';
}
