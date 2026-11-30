export async function showSettings(invoke) {
  const settings = document.querySelector('#settings');
  const form = document.querySelector('#publisher-form');
  const publisher = document.querySelector('#publisher');
  const useCurrentAccount = document.querySelector('#use-current-account');
  const save = form.querySelector('[type="submit"]');
  const status = document.querySelector('#settings-status');
  settings.hidden = false;

  try {
    const { accountId, currentAccountId, error } = await invoke('getPublisher');
    if (error) {
      status.textContent = error;
      return;
    }

    publisher.value = accountId ?? '';
    status.textContent = accountId ? '' : 'Choose a publisher to accept Jira reports.';
    form.hidden = false;
    useCurrentAccount.hidden = !currentAccountId;
    useCurrentAccount.addEventListener('click', () => {
      publisher.value = currentAccountId;
      publisher.focus();
      status.textContent = '';
    });

    form.addEventListener('submit', async event => {
      event.preventDefault();
      publisher.disabled = save.disabled = useCurrentAccount.disabled = true;
      status.textContent = 'Saving publisher…';
      try {
        const result = await invoke('setPublisher', { accountId: publisher.value });
        status.textContent = result.error ?? 'Report publisher saved.';
        if (result.accountId) publisher.value = result.accountId;
      } catch {
        status.textContent = 'Jira could not save the publisher. Try again.';
      } finally {
        publisher.disabled = save.disabled = useCurrentAccount.disabled = false;
      }
    });
  } catch {
    status.textContent = 'Jira could not read the settings. Reload to retry.';
  }
}
