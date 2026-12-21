import { serveGate } from './deploy-gate.mjs';

// This version checks the role itself, then asks Release Review about the action.
serveGate(async (review, action, role) => role === 'maintainer' && await review(action, 'maintainer'));
