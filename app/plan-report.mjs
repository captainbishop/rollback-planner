import { planChain } from './chain-planner.mjs';
import { planRollback } from './planner.mjs';

export function planReport(report, now = Date.now()) {
  return report?.schema === 3 ? planChain(report, now) : planRollback(report, now);
}
