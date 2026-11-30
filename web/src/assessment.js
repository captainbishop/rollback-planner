import { selectRollbackScope, unknownPlan } from '../../app/planner.mjs';
import { archiveRecordPath } from '../../app/record-archive.mjs';

const field = id => document.getElementById(id);
const scope = field('scope');
const embedded = window.parent !== window;
const labels = { verified: 'Checks passed', conflict: 'Conflict', unknown: 'Unverified' };
const checkLabels = { pass: 'Passed', fail: 'Failed', unknown: 'Unknown' };
const shortVersion = record => record.version.replace(/^sha256:/, '').slice(0, 12);
let snapshot;
let expiryTimer;

function element(tag, className, value) {
  const item = document.createElement(tag);
  if (className) item.className = className;
  if (value) item.textContent = value;
  return item;
}

function sourceLink(text, url) {
  const link = element('a', '', text);
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  if (embedded) link.addEventListener('click', async event => {
    event.preventDefault();
    const { router } = await import('@forge/bridge');
    await router.open(url);
  });
  return link;
}

function version(record) {
  const code = element('code', '', shortVersion(record));
  code.title = record.version;
  return code;
}

function recordView(url, archive, linkLabel, savedLabel) {
  if (!archive) return sourceLink(linkLabel + ' ↗', url);
  const doc = archive[url];
  if (doc) {
    const details = element('details', 'saved-record');
    details.append(element('summary', '', savedLabel));
    details.addEventListener('toggle', () => {
      if (!details.open || details.querySelector('pre')) return;
      const formatted = JSON.stringify(doc, null, 2);
      details.append(element('pre', '', formatted.length <= 64_000 ? formatted : JSON.stringify(doc)));
    });
    return details;
  }
  const path = element('code', 'record-path', 'Locating archive file…');
  archiveRecordPath(url).then(file => { path.textContent = file; }).catch(() => {
    path.textContent = 'Look up this source URL in the archive: ' + url;
  });
  return path;
}

function evidenceDetails({ check, versions }, source) {
  const details = element('details', 'proof');
  details.append(element('summary', '', 'View step evidence'));
  const records = element('dl');
  const archive = source.archive;
  const urls = [check.url, versions.consumer.url, versions.provider.url].filter(Boolean);
  if (archive && urls.some(url => !archive[url])) {
    const hint = element('p', 'archive-hint');
    if (source.url) {
      const attempt = source.runId.match(/^(\d+)-(\d+)$/);
      const name = attempt ? 'rollback-evidence-' + attempt[2] : 'the evidence archive';
      hint.append('Download ' + name + ' from ', sourceLink('the CI run ↗', source.url), ' and open the files listed below.');
    } else {
      hint.textContent = 'Open the listed files in the evidence folder printed by the verification runner.';
    }
    details.append(hint);
  }
  if (check.url) {
    const value = element('dd');
    const results = archive?.[check.url]?.testResults;
    if (check.result === 'fail' && Array.isArray(results)) {
      const mismatch = results.filter(test => test?.success === false && Array.isArray(test.mismatches))
        .flatMap(test => test.mismatches).find(item => typeof item?.description === 'string' && item.description.trim());
      if (mismatch) value.append(element('p', 'mismatch', mismatch.description));
    }
    value.append(recordView(check.url, archive, 'Open Pact verification', 'View Pact verification'));
    records.append(element('dt', '', 'Verified ' + new Date(check.verifiedAt).toLocaleString()), value);
  }
  for (const role of ['consumer', 'provider']) {
    const record = versions[role];
    const link = element('dd');
    if (archive) link.append(element('span', 'deployment-id', record.id));
    link.append(recordView(record.url, archive, record.id, 'View ' + record.name + ' deployment'));
    records.append(element('dt', '', record.name + ' deployment'), link,
      element('dt', '', record.name + ' version'), element('dd', '', record.version));
  }
  details.append(records);
  return details;
}

function orderCard(order, source) {
  const first = order.steps[0];
  const solo = order.steps.length === 1;
  const card = element('article', 'order ' + order.status);
  const header = element('header', 'order-header');
  const name = first.versions[first.service].name;
  header.append(element('h3', '', name + (solo ? ' only' : ' first')), element('span', 'badge', labels[order.status]));
  const steps = element('ol', 'steps');
  for (const step of order.steps) {
    const { check, service, versions } = step;
    const row = element('li', 'step ' + check.result);
    const body = element('div', 'step-body');
    const heading = element('div', 'step-heading');
    heading.append(element('h4', '', 'Roll back ' + versions[service].name), element('span', 'check', checkLabels[check.result]));
    const pair = element('p', 'pair');
    pair.append(versions.consumer.name + ' ', version(versions.consumer), ' × ', versions.provider.name + ' ', version(versions.provider));
    body.append(heading, pair);
    if (check.result === 'unknown') body.append(element('p', 'pair', check.detail));
    body.append(evidenceDetails(step, source));
    row.append(body);
    steps.append(row);
  }
  card.append(header, steps);
  return card;
}

function deploymentTable(records, selected) {
  const table = element('table', 'deployments');
  const head = table.createTHead().insertRow();
  for (const label of ['Service', 'Current version', 'After rollback']) {
    const th = element('th', '', label);
    th.scope = 'col';
    head.append(th);
  }
  const body = table.createTBody();
  for (const role of ['consumer', 'provider']) {
    const { current, target } = records[role];
    const row = body.insertRow();
    const name = element('th', '', current.name);
    name.scope = 'row';
    row.append(name);
    row.insertCell().append(version(current));
    const after = row.insertCell();
    if (target && (selected === 'both' || selected === role)) after.append(version(target));
    else after.append(element('span', 'held', 'Unchanged'));
  }
  return table;
}

function decision(plan, selected) {
  if (!plan.orders.length) return ['Evidence required', 'Rollback order unknown', plan.reason];
  if (selected !== 'both') {
    const { service, versions } = plan.orders[0].steps[0];
    const held = versions[service === 'consumer' ? 'provider' : 'consumer'];
    const outcomes = { verified: 'Contract check passed', conflict: 'Contract check failed', unknown: 'Contract check unknown' };
    return [versions[service].name + ' only', outcomes[plan.status], held.name + ' stays on ' + shortVersion(held) + '.'];
  }
  if (plan.recommendedOrder) {
    const recommended = plan.orders.find(order => order.id === plan.recommendedOrder);
    const step = recommended.steps[0];
    const alternative = plan.orders.find(order => order !== recommended);
    const blockingResult = alternative.status === 'conflict' ? 'fail' : 'unknown';
    const index = alternative.steps.findIndex(item => item.check.result === blockingResult);
    const other = alternative.steps[index]?.check.result === 'fail' ? 'failed' : 'has no conclusive result';
    return ['Recommended order', step.versions[step.service].name + ' first',
      'In the reverse order, step ' + (index + 1) + ' ' + other + '.'];
  }
  if (plan.status === 'verified') return ['Contract assessment', 'Either order passed', 'Both sequences passed the contract checks for these versions.'];
  if (plan.status === 'conflict') return ['Contract assessment', 'Both orders have a conflict', 'Each sequence contains a failed contract check. Open the step evidence below.'];
  return ['Contract assessment', 'Rollback order unknown', 'The available checks do not establish a verified sequence.'];
}

function draw() {
  if (!snapshot) return;
  const selected = scope.value;
  const plan = selectRollbackScope(snapshot, selected);
  const hasEvidence = Boolean(plan.orders.length);
  for (const id of ['controls', 'comparison', 'observed']) field(id).hidden = !hasEvidence;
  field('environment').textContent = plan.environment ?? 'Deployment evidence';
  const notice = field('notice');
  notice.className = 'notice ' + plan.status;
  const [label, title, explanation] = decision(plan, selected);
  const copy = element('div', 'decision-copy');
  copy.append(element('p', 'eyebrow', label), element('h2', '', title), element('p', 'reason', explanation));
  const signal = element('span', 'signal', { verified: '✓', conflict: '!', unknown: '?' }[plan.status]);
  signal.setAttribute('aria-hidden', 'true');
  notice.replaceChildren(signal, copy);
  const path = plan.orders.find(order => order.id === plan.recommendedOrder)
    ?? (plan.orders.length === 1 ? plan.orders[0] : null);
  if (path) {
    const metric = element('div', 'metric');
    const passed = path.steps.filter(step => step.check.result === 'pass').length;
    const caption = path.steps.length === 1 ? 'step passed' : 'steps passed';
    metric.append(element('strong', '', passed + '/' + path.steps.length), element('span', '', caption));
    notice.append(metric);
  }
  const ordered = [...plan.orders].sort((a, b) => Number(b.id === plan.recommendedOrder) - Number(a.id === plan.recommendedOrder));
  field('comparison-title').textContent = selected === 'both' ? 'Compare rollback orders' : 'Rollback step';
  field('orders').replaceChildren(...ordered.map(order => orderCard(order, plan.source)));
  field('deployments').replaceChildren(...(hasEvidence ? [deploymentTable(plan.deployments, selected)] : []));
  field('deadline').textContent = hasEvidence ? 'Evidence expires at ' + new Date(plan.expiresAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
  const source = field('source');
  source.replaceChildren();
  if (hasEvidence) {
    source.append(element('span', '', 'Pact Broker · captured ' + new Date(plan.capturedAt).toLocaleString()));
    if (plan.source.url) source.append(sourceLink('Open CI run ↗', plan.source.url));
    else source.append(element('span', '', 'Run ' + plan.source.runId));
  }
}

export function setPlan(plan) {
  const previous = scope.value;
  const sameReport = snapshot?.source?.runId === plan.source?.runId && snapshot?.capturedAt === plan.capturedAt;
  snapshot = plan;
  clearTimeout(expiryTimer);
  const choices = [];
  if (plan.deployments && plan.expiresAt > Date.now()) {
    if (plan.orders.length > 1) choices.push(new Option('Both services', 'both'));
    for (const role of ['consumer', 'provider']) {
      const { current, target } = plan.deployments[role];
      if (target) choices.push(new Option(current.name + ' only', role));
    }
    expiryTimer = setTimeout(() => setPlan(unknownPlan('The evidence has expired. Collect a fresh report.')), plan.expiresAt - Date.now());
  }
  scope.replaceChildren(...choices);
  scope.hidden = field('scope-label').hidden = choices.length < 2;
  if (sameReport && choices.some(choice => choice.value === previous)) scope.value = previous;
  draw();
}

scope.addEventListener('change', draw);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && snapshot?.expiresAt <= Date.now()) draw();
});
