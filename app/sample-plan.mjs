import { planReport } from './plan-report.mjs';
import { sampleReport } from './sample-report.mjs';
import { servicesReport } from './sample-services-report.mjs';

const reports = { services: servicesReport, pact: sampleReport };

// Samples are evaluated as of their capture time and never stand in for an issue's own evidence.
export function samplePlan(name = 'services') {
  const report = Object.hasOwn(reports, name) ? reports[name] : servicesReport;
  const plan = planReport(report, Date.parse(report.capturedAt));
  return { ...plan, sample: true, expiresAt: Infinity };
}
