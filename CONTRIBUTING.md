# Contributing to Rollback Planner

Use Node.js 24. Run `npm ci`, `npm test` and `npm run build` from the project root. The build writes the Jira panel to `web/dist/`.

For a change to rollback decisions or evidence collection, run the [Pact verification](docs/jira-setup.md#reproduce-the-codegeist-demo). Include the affected version pairing, its expected result and the run that demonstrates the change. For a panel change, check both the populated assessment and the state shown when the issue has no usable report.

In a pull request, describe what changed for the responder or site administrator and how you verified it. Use a test issue for screenshots and reports. Keep customer evidence and credentials out of public issues, commits and pull requests.

Send security findings through the [private reporting route](SECURITY.md).
