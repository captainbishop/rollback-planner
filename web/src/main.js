import { setPlan, shownPlan } from './assessment.js';
import { unknownPlan } from '../../app/planner.mjs';
import { samplePlan } from '../../app/sample-plan.mjs';
import './style.css';
import { showSettings } from './settings.js';

const refresh = document.querySelector('#refresh');
const upload = document.querySelector('#upload');
const fileInput = document.querySelector('#report-file');
const uploadStatus = document.querySelector('#upload-status');
const viewSample = document.querySelector('#view-sample');
const closeSample = document.querySelector('#close-sample');
const sampleChoice = document.querySelector('#sample-choice');
const addToIssue = document.querySelector('#add-to-issue');
const inForge = window.parent !== window;
let issuePlan;
let connected = false;
let sampleShown = false;

function showIssue(plan) {
  issuePlan = plan;
  upload.hidden = !plan.canUpload;
  upload.classList.toggle('primary', !plan.orders.length);
  viewSample.classList.toggle('primary', !plan.canUpload);
  setPlan(plan);
}

function showSample() {
  sampleShown = true;
  uploadStatus.hidden = refresh.hidden = upload.hidden = true;
  setPlan(samplePlan(sampleChoice.value));
}

function leaveSample() {
  sampleShown = false;
  uploadStatus.hidden = true;
  refresh.hidden = !connected;
  showIssue(issuePlan);
  if (viewSample.offsetParent) viewSample.focus();
}

function renderUnavailable(reason) {
  showIssue(unknownPlan(reason));
}

async function load(invoke) {
  refresh.disabled = upload.disabled = viewSample.disabled = true;
  refresh.querySelector('span').textContent = 'Reading evidence…';
  try {
    showIssue(await invoke('getPlan'));
  } catch {
    renderUnavailable('Jira could not read the report. Reload to retry.');
  } finally {
    refresh.disabled = upload.disabled = viewSample.disabled = false;
    refresh.querySelector('span').textContent = 'Reload report';
  }
}

async function addPlan(invoke) {
  const plan = shownPlan();
  if (!plan) return;
  addToIssue.disabled = true;
  uploadStatus.hidden = false;
  uploadStatus.textContent = 'Adding the plan…';
  try {
    const { error } = await invoke('addToIssue', { ...plan, sample: sampleShown ? sampleChoice.value : undefined });
    uploadStatus.textContent = error ?? 'Added as a comment. Refresh the issue to see it.';
  } catch {
    uploadStatus.textContent = 'Jira could not add the comment. Try again.';
  } finally {
    addToIssue.disabled = false;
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
    const { moduleKey, theme } = await view.getContext();
    if (theme?.colorMode === 'light' || theme?.colorMode === 'dark') {
      document.documentElement.dataset.colorMode = theme.colorMode;
    }
    void view.theme.enable().catch(() => {});
    if (moduleKey === 'rollback-planner-settings') {
      document.querySelector('#planner').hidden = true;
      await showSettings(invoke);
      return;
    }
    connected = true;
    refresh.hidden = false;
    refresh.addEventListener('click', () => load(invoke));
    upload.addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', () => uploadReport(invoke));
    addToIssue.addEventListener('click', () => addPlan(invoke));
    await load(invoke);
  } catch {
    renderUnavailable('Jira could not open Rollback Planner. Reload to retry.');
  }
}

sampleChoice.addEventListener('change', showSample);
if (inForge) {
  viewSample.addEventListener('click', showSample);
  closeSample.addEventListener('click', leaveSample);
  void start();
} else {
  document.querySelector('#sample-note').textContent = "These are real results from this app's own checks. In Jira, the panel shows the evidence for the open issue.";
  closeSample.hidden = true;
  showSample();
}
