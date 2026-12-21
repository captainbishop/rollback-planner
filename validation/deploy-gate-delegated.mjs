import { serveGate } from './deploy-gate.mjs';

// This version leaves the role check to Release Review.
serveGate((review, action, role) => review(action, role));
