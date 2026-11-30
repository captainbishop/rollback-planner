import { setPlan } from './assessment.js';
import { unknownPlan } from '../../app/planner.mjs';
import './style.css';
import { showSettings } from './settings.js';

const refresh = document.querySelector('#refresh');
const upload = document.querySelector('#upload');
const fileInput = document.querySelector('#report-file');
const uploadStatus = document.querySelector('#upload-status');
const inForge = window.parent !== window;

function renderUnavailable(reason) {
  setPlan(unknownPlan(reason));
}

async function load(invoke) {
  refresh.disabled = upload.disabled = true;
  refresh.querySelector('span').textContent = 'Reading evidence…';
  try {
    const plan = await invoke('getPlan');
    upload.hidden = !plan.canUpload;
    setPlan(plan);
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
