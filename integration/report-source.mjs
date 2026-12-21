import { randomUUID } from 'node:crypto';

export function reportSource(localPrefix) {
  const { GITHUB_REPOSITORY, GITHUB_RUN_ID, GITHUB_RUN_ATTEMPT = '1' } = process.env;
  if (GITHUB_REPOSITORY && GITHUB_RUN_ID) {
    return {
      runId: GITHUB_RUN_ID + '-' + GITHUB_RUN_ATTEMPT,
      url: 'https://github.com/' + GITHUB_REPOSITORY + '/actions/runs/' + GITHUB_RUN_ID,
    };
  }
  const { CI_JOB_URL, BUILD_URL } = process.env;
  return { runId: localPrefix + '-' + randomUUID(), url: CI_JOB_URL ?? BUILD_URL ?? null };
}
