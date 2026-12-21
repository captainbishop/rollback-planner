import { planRollback } from './planner.mjs';
import { sampleReport } from './sample-report.mjs';

// The sample is evaluated as of its capture time and never stands in for an issue's own evidence.
export function samplePlan() {
  const plan = planRollback(sampleReport, Date.parse(sampleReport.capturedAt));
  return { ...plan, sample: true, expiresAt: Infinity };
}
