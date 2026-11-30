import './style.css';
import { showSettings } from './settings.js';

const refresh = document.querySelector('#refresh');
const upload = document.querySelector('#upload');
const fileInput = document.querySelector('#report-file');
const uploadStatus = document.querySelector('#upload-status');
const notice = document.querySelector('#notice');
const deployments = document.querySelector('#deployments');
const orders = document.querySelector('#orders');
const source = document.querySelector('#source');
const environment = document.querySelector('#environment');
const inForge = window.parent !== window;
const statusLabel = { verified: 'Contract checks passed', conflict: 'Conflict', unknown: 'Unknown' };
const checkLabel = { pass: 'Passed', fail: 'Failed', unknown: 'Unknown' };
let expiryTimer;

function node(tag, className, content) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (content) element.textContent = content;
  return element;
}

function proofLink(label, url) {
  const link = node('a', '', label);
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  if (inForge) {
    link.addEventListener('click', async event => {
      event.preventDefault();
      const { router } = await import('@forge/bridge');
      await router.open(url);
    });
  }
  return link;
}

function showDeployments(records) {
  deployments.replaceChildren();
  if (!records) return;
  for (const service of ['provider', 'consumer']) {
    const { current, target } = records[service];
    const item = node('div', 'deployment');
    const versions = node('p', 'versions');
    versions.append(node('span', '', current.version.slice(0, 12)), node('span', 'arrow', '→'), node('span', '', target.version.slice(0, 12)));
    item.append(node('h2', '', current.name), versions);
    deployments.append(item);
  }
}

function showOrder(order, recommended) {
  const panel = node('article', 'order ' + order.status);
  const header = node('div', 'order-header');
  const label = node('div');
  const first = order.steps[0];
  const firstName = first.versions[first.service].name;
  label.append(node('h2', '', firstName + ' first'));
  header.append(label, node('span', 'status-chip', statusLabel[order.status]));
  panel.append(header);
  const list = node('ol', 'steps');
  for (const step of order.steps) {
    const { check, service, versions } = step;
    const row = node('li', 'step ' + check.result);
    const text = node('div', 'step-body');
    const heading = node('div', 'step-title');
    heading.append(
      node('h3', '', 'Roll back ' + versions[service].name + ' to ' + versions[service].version.slice(0, 12)),
      node('span', 'result', checkLabel[check.result]),
    );
    text.append(heading, node('p', 'pair', versions.consumer.name + ' ' + versions.consumer.version.slice(0, 12)
      + ' × ' + versions.provider.name + ' ' + versions.provider.version.slice(0, 12)));
    text.append(node('p', 'explanation', check.detail));
    const details = node('details');
    details.append(node('summary', '', 'View step evidence'));
    const records = node('dl');
    if (check.url) {
      const verification = node('dd');
      verification.append(proofLink('Open Pact verification ↗', check.url));
      records.append(node('dt', '', 'Verified ' + new Date(check.verifiedAt).toLocaleString()), verification);
    }
    for (const role of ['consumer', 'provider']) {
      const record = versions[role];
      const id = node('dd');
      id.append(proofLink(record.id + ' ↗', record.url));
      records.append(node('dt', '', record.name + ' deployment'), id);
      records.append(node('dt', '', record.name + ' version'), node('dd', '', record.version));
    }
    details.append(records);
    text.append(details);
    row.append(text);
    list.append(row);
  }
  panel.append(list);
  if (recommended) panel.setAttribute('aria-label', 'Verified order: ' + firstName + ' first');
  return panel;
}

function showSource(plan) {
  source.replaceChildren();
  if (!plan.source) return;
  source.append(node('span', '', 'Pact Broker snapshot · ' + new Date(plan.capturedAt).toLocaleString()));
  if (plan.source.url) {
    source.append(proofLink('CI run ' + plan.source.runId + ' ↗', plan.source.url));
  } else {
    source.append(node('span', '', 'Run ' + plan.source.runId));
  }
}

function render(plan) {
  clearTimeout(expiryTimer);
  if (plan.expiresAt) {
    const remaining = plan.expiresAt - Date.now();
    if (remaining <= 0) {
      renderUnavailable('The evidence has expired. Collect a fresh report.');
      return;
    }
    expiryTimer = setTimeout(() => renderUnavailable('The evidence has expired. Collect a fresh report.'), remaining);
  }
  environment.textContent = plan.environment ?? 'Deployment evidence';
  notice.className = 'notice ' + plan.status;
  let summary = 'Rollback order unknown';
  if (plan.recommendedOrder) {
    const [first] = plan.recommendedOrder.split('-');
    summary = 'Contract checks support ' + plan.deployments[first].current.name + ' first';
  } else if (plan.status === 'verified') {
    summary = 'Both orders passed the contract checks';
  } else if (plan.status === 'conflict') {
    summary = 'Neither order passed the contract checks';
  }
  notice.replaceChildren(
    node('span', 'signal', plan.status === 'verified' ? '✓' : '!'),
    node('div', 'summary', summary),
  );
  if (plan.reason) notice.append(node('p', 'reason', plan.reason));
  showDeployments(plan.deployments);
  orders.replaceChildren(...plan.orders.map(order => showOrder(order, plan.recommendedOrder === order.id)));
  showSource(plan);
}

function renderUnavailable(reason) {
  render({ status: 'unknown', reason, orders: [] });
}

async function load(invoke) {
  refresh.disabled = upload.disabled = true;
  refresh.querySelector('span').textContent = 'Reading evidence…';
  try {
    const plan = await invoke('getPlan');
    upload.hidden = !plan.canUpload;
    render(plan);
  } catch {
    upload.hidden = true;
    renderUnavailable('Jira could not read the report. Reload to retry.');
  } finally {
    refresh.disabled = upload.disabled = false;
    refresh.querySelector('span').textContent = 'Reload report';
  }
}

async function uploadReport(invoke) {
  const [file] = fileInput.files;
  fileInput.value = '';
  if (!file) return;
  uploadStatus.hidden = false;
  if (file.size > 64_000) {
    uploadStatus.textContent = 'Choose a rollback report under 64 KB.';
    return;
  }

  refresh.disabled = upload.disabled = true;
  uploadStatus.textContent = 'Uploading report…';
  try {
    const { error } = await invoke('uploadReport', { contents: await file.text() });
    uploadStatus.textContent = error ?? 'Report uploaded.';
    if (!error) await load(invoke);
  } catch {
    uploadStatus.textContent = 'Jira could not save the report. Try again.';
  } finally {
    refresh.disabled = upload.disabled = false;
  }
}

async function start() {
  try {
    const { invoke, view } = await import('@forge/bridge');
    const { moduleKey } = await view.getContext();
    if (moduleKey === 'rollback-planner-settings') {
      document.querySelector('#planner').hidden = true;
      await showSettings(invoke);
      return;
    }
    refresh.hidden = false;
    refresh.addEventListener('click', () => load(invoke));
    upload.addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', () => uploadReport(invoke));
    await load(invoke);
  } catch {
    renderUnavailable('Jira could not open Rollback Planner. Reload to retry.');
  }
}

if (inForge) {
  void start();
} else {
  renderUnavailable('Open the planner in a Jira issue to load evidence from your Pact Broker.');
}
