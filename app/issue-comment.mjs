import { summarizePlan } from './plan-summary.mjs';

const text = (value, ...marks) => ({ type: 'text', text: value, ...(marks.length && { marks }) });
const strong = { type: 'strong' };
const paragraph = (...content) => ({ type: 'paragraph', content });
const time = value => new Date(value).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' }) + ' UTC';
const results = { pass: 'Passed', fail: 'Failed', unknown: 'No result' };

function stepItem(step) {
  const checks = step.checks ?? [{ runningTogether: step.runningTogether, result: step.contractCheck, detail: step.detail }];
  return {
    type: 'listItem',
    content: [
      paragraph(text('Roll back ' + step.rollBack, strong), ...(step.to ? [text(' from ' + step.from + ' to ' + step.to)] : [])),
      ...checks.map(check => paragraph(text(results[check.result] + ': ', strong), text(check.runningTogether.join(' with ') + '. ' + check.detail))),
    ],
  };
}

export function planComment(plan, issueKey) {
  const summary = summarizePlan(plan, issueKey);
  const recommended = summary.orders.filter(order => order.recommended);
  const shown = recommended.length ? recommended : summary.orders;
  const reasons = [...(summary.whyThisOrder ?? []), ...(summary.blockedBy ?? [])];
  return {
    version: 1,
    type: 'doc',
    content: [
      ...(summary.sample ? [{ type: 'panel', attrs: { panelType: 'warning' }, content: [paragraph(text("Sample incident. This isn't evidence for this issue."))] }] : []),
      { type: 'heading', attrs: { level: 3 }, content: [text(summary.label + ': ' + summary.answer)] },
      paragraph(text(summary.reason)),
      ...shown.flatMap(order => [
        ...(shown.length > 1 ? [paragraph(text(order.order, strong))] : []),
        { type: 'orderedList', content: order.steps.map(stepItem) },
      ]),
      ...(reasons.length ? [paragraph(text(summary.blockedBy?.length ? 'What blocks this rollback' : 'Why the order matters', strong)), { type: 'bulletList', content: reasons.map(reason => ({ type: 'listItem', content: [paragraph(text(reason))] })) }] : []),
      paragraph(
        text('Evidence for ' + summary.environment + ', captured ' + time(summary.capturedAt) + '. '
          + (summary.expiresAt ? 'Check again if anything has been deployed since, or after ' + time(summary.expiresAt) + '. ' : '')),
        ...(summary.ciRun ? [text('Open the CI run', { type: 'link', attrs: { href: summary.ciRun } }), text('. ')] : []),
        text(summary.limits),
      ),
    ],
  };
}
