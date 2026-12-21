# Reporting a security issue

Contact the app operator privately using the support contact shown on the [Atlassian installation page](README.md#try-it-in-jira). Include the affected version, the action you took, and the access or result you expected. Redact account identifiers, tokens and customer deployment records.

## How the app handles evidence

Jira site administrators choose the publisher. The panel checks the signed-in user's issue access. A manual upload also requires the configured publisher account and permission to add attachments to that issue. Reports are bound to the Jira issue key and expire for decisions 30 minutes after capture.

The app writes to Jira only when someone selects **Add to issue** or asks the Rovo agent to add the plan. The comment is posted from that person's account, with their permissions. The tools offered through MCP and the reusable skill are read-only.

The app trusts the configured publisher to supply accurate reports. The team collector links to the original Pact Broker records and can include the expected and actual HTTP codes from a status mismatch. The full team records stay in Pact Broker and require broker access. The bundled verifier includes copies from its temporary broker in its report. People with access to the Jira issue can read those copies. Reports from other CI checks contain the service names, versions, results and links your pipeline supplies.

The [privacy policy](https://gist.github.com/captainbishop/f0a5ede4d4183a55ac90ffbada1c1773) explains Forge storage, retention and how to request help with data.
