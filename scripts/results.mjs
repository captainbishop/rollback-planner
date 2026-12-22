import { readFile, writeFile } from 'node:fs/promises';
import { planChain } from '../app/chain-planner.mjs';
import { databaseNote, decision } from '../app/decision.mjs';
import { reportFilename } from '../app/jira-evidence.mjs';
import { reportFromResults } from '../integration/ci-results.mjs';
import { publishEvidence, requireIssueKey } from '../integration/jira-attachment.mjs';
import { reportSource } from '../integration/report-source.mjs';

try {
  const [file] = process.argv.slice(2).filter(argument => !argument.startsWith('--'));
  if (!file) throw new Error('Usage: npm run evidence:results -- results.json [--publish]');
  const issueKey = requireIssueKey(process.env.JIRA_ISSUE_KEY);
  const report = reportFromResults(JSON.parse(await readFile(file, 'utf8')), issueKey, reportSource('ci'));
  const plan = planChain(report);
  const [label, title, reason] = decision(plan);
  console.log([label + ': ' + title, reason, databaseNote(plan)].filter(Boolean).join('\n'));
  for (const step of plan.orders[0].steps) console.log('  ' + step.name + ': ' + step.result);
  if (process.argv.includes('--publish')) await publishEvidence(report);
  else {
    await writeFile(reportFilename, JSON.stringify(report, null, 2));
    console.log('Saved ' + reportFilename + ' for ' + issueKey + '.');
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
