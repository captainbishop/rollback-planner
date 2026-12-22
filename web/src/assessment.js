import { selectRollbackScope } from '../../app/planner.mjs';
import { blockerText, databaseNote, decision, ruleText, shortLabel, shortVersion } from '../../app/decision.mjs';
import { archiveRecordPath } from '../../app/record-archive.mjs';

const field = id => document.getElementById(id);
const scope = field('scope');
const embedded = window.parent !== window;
const labels = { verified: 'Checks passed', conflict: 'Conflict', unknown: 'Unverified' };
const checkLabels = { pass: 'Passed', fail: 'Failed', unknown: 'Unknown' };
const setupGuide = 'https://github.com/captainbishop/rollback-planner/blob/main/docs/jira-setup.md';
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

function versionLabel(value) {
  const code = element('code', '', shortLabel(value));
  code.title = value;
  return code;
}

const version = record => versionLabel(record.version);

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
    if (check.result === 'fail' && !check.statusMismatch && Array.isArray(results)) {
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
    if (check.statusMismatch) body.append(element('p', 'pair mismatch', check.statusMismatch));
    body.append(evidenceDetails(step, source));
    row.append(body);
    steps.append(row);
  }
  card.append(header, steps);
  return card;
}

function versionTable(rows) {
  const table = element('table', 'deployments');
  const head = table.createTHead().insertRow();
  for (const label of ['Service', 'Current version', 'After rollback']) {
    const th = element('th', '', label);
    th.scope = 'col';
    head.append(th);
  }
  const body = table.createTBody();
  for (const { name, current, target } of rows) {
    const row = body.insertRow();
    const heading = element('th', '', name);
    heading.scope = 'row';
    row.append(heading);
    row.insertCell().append(versionLabel(current));
    row.insertCell().append(target ? versionLabel(target) : element('span', 'held', 'Unchanged'));
  }
  return table;
}

function deploymentTable(records, selected) {
  return versionTable(['consumer', 'provider'].map(role => {
    const { current, target } = records[role];
    return {
      name: current.name,
      current: current.version,
      target: target && (selected === 'both' || selected === role) ? target.version : null,
    };
  }));
}

function card(title, status, label) {
  const item = element('article', 'order ' + status);
  const header = element('header', 'order-header');
  header.append(element('h3', '', title), element('span', 'badge', label));
  item.append(header);
  return item;
}

function chainSteps({ steps, status }) {
  const item = card(steps.length === 1 ? 'Rollback step' : 'Rollback steps', status, labels[status]);
  const list = element('ol', 'steps');
  for (const step of steps) {
    const row = element('li', 'step ' + step.result);
    const body = element('div', 'step-body');
    const heading = element('div', 'step-heading');
    heading.append(element('h4', '', 'Roll back ' + step.name), element('span', 'check', checkLabels[step.result]));
    body.append(heading);
    if (!step.checks.length) body.append(element('p', 'pair', 'No other service in this report depends on it.'));
    for (const { consumer, provider, result, detail, url } of step.checks) {
      const pair = element('p', 'pair');
      pair.append(consumer.name + ' ', version(consumer), ' × ', provider.name + ' ', version(provider));
      const note = element('p', 'pair' + (result === 'fail' ? ' mismatch' : ''), detail);
      if (url) note.append(' ', sourceLink('Open check ↗', url));
      body.append(pair, note);
    }
    row.append(body);
    list.append(row);
  }
  item.append(list);
  return item;
}

function chainReasons({ rules, blockers }) {
  if (!rules.length && !blockers.length) return null;
  const item = card(blockers.length ? 'What blocks this rollback' : 'Why the order matters', 'conflict', 'Conflicts found');
  const list = element('ul', 'reasons');
  for (const blocker of blockers) {
    const row = element('li');
    row.append(element('h4', '', blocker.services.join(' and ')), element('p', 'pair', blockerText(blocker)));
    list.append(row);
  }
  for (const rule of rules) {
    const row = element('li');
    row.append(element('h4', '', rule.before + ' before ' + rule.after), element('p', 'pair', ruleText(rule)));
    list.append(row);
  }
  item.append(list);
  return item;
}

function draw() {
  if (!snapshot) return;
  const selected = scope.value;
  const chain = snapshot.kind === 'chain';
  const plan = selectRollbackScope(snapshot, chain ? 'both' : selected);
  const hasEvidence = Boolean(plan.orders.length);
  for (const id of ['comparison', 'observed', 'controls']) field(id).hidden = !hasEvidence;
  if (chain && plan.sample) field('controls').hidden = true;
  field('sample-offer').hidden = hasEvidence;
  field('add-to-issue').hidden = !embedded || !hasEvidence;
  field('sample-banner').hidden = !plan.sample;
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
    const passed = path.steps.filter(step => (step.check ?? step).result === 'pass').length;
    const caption = path.steps.length === 1 ? 'step passed' : 'steps passed';
    metric.append(element('strong', '', passed + '/' + path.steps.length), element('span', '', caption));
    notice.append(metric);
  }
  const caution = databaseNote(plan);
  field('database-note').hidden = !caution;
  field('database-note').textContent = caution ?? '';
  const ordered = [...plan.orders].sort((a, b) => Number(b.id === plan.recommendedOrder) - Number(a.id === plan.recommendedOrder));
  if (plan.kind === 'chain') {
    field('comparison-title').textContent = plan.status === 'verified' ? 'Rollback plan' : 'Closest order';
    field('orders').replaceChildren(...[chainSteps(plan.orders[0]), chainReasons(plan)].filter(Boolean));
    field('deployments').replaceChildren(versionTable(plan.services));
  } else {
    field('comparison-title').textContent = selected === 'both' ? 'Compare rollback orders' : 'Rollback step';
    field('orders').replaceChildren(...ordered.map(order => orderCard(order, plan.source)));
    field('deployments').replaceChildren(...(hasEvidence ? [deploymentTable(plan.deployments, selected)] : []));
  }
  field('deadline').textContent = hasEvidence && !plan.sample ? 'Evidence expires at ' + new Date(plan.expiresAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
  const source = field('source');
  source.replaceChildren();
  if (hasEvidence) {
    source.append(element('span', '', (plan.kind === 'chain' ? 'CI checks' : 'Pact Broker') + ' · captured ' + new Date(plan.capturedAt).toLocaleString()));
    if (plan.source.url) source.append(sourceLink('Open CI run ↗', plan.source.url));
    else source.append(element('span', '', 'Run ' + plan.source.runId));
  } else if (plan.problem === 'publisher') {
    source.append(sourceLink('How to choose a publisher ↗', setupGuide + '#choose-a-report-publisher'));
  } else if (['expired', 'missing', 'wrong-issue'].includes(plan.problem)) {
    if (plan.source?.url) source.append(sourceLink('Open previous CI run ↗', plan.source.url));
    source.append(sourceLink('How to get a fresh report ↗', setupGuide + '#get-a-fresh-report'));
  }
}

export function shownPlan() {
  if (!snapshot?.orders.length || snapshot.expiresAt <= Date.now()) return null;
  const { runId } = snapshot.source;
  return { runId, capturedAt: snapshot.capturedAt, scope: snapshot.kind === 'chain' ? undefined : scope.value };
}

export function setPlan(plan) {
  const previous = scope.value;
  const sameReport = snapshot?.source?.runId === plan.source?.runId && snapshot?.capturedAt === plan.capturedAt;
  snapshot = plan;
  clearTimeout(expiryTimer);
  const choices = [];
  if (plan.kind === 'chain' && !plan.sample) expiryTimer = setTimeout(draw, plan.expiresAt - Date.now());
  if (plan.deployments && plan.expiresAt > Date.now()) {
    if (plan.orders.length > 1) choices.push(new Option('Both services', 'both'));
    for (const role of ['consumer', 'provider']) {
      const { current, target } = plan.deployments[role];
      if (target) choices.push(new Option(current.name + ' only', role));
    }
    if (!plan.sample) expiryTimer = setTimeout(draw, plan.expiresAt - Date.now());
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
