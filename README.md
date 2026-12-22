<p align="center">
  <a href="#try-it-in-jira"><img src="docs/banner.png" alt="Rollback Planner for Jira" width="100%"></a>
</p>

# Rollback Planner for Jira

When several services need to roll back during an outage, the on-call engineer has to decide which one goes first. The older versions may work together, but they can't all switch at once. Partway through, an old version runs beside a new one, and that pair might not work.

Rollback Planner looks for an order that passes at every step and shows it on the incident's Jira issue. It works with Pact contract results, or with any test your CI can run on a pair of versions.

**[Watch the demo video](https://youtu.be/cAiESCw8h98)** to see a rollback go wrong, and how the app finds the right order.

<p align="center">
  <a href="manifest.yml"><img src="https://img.shields.io/badge/Atlassian-Forge-1868DB?style=flat-square" alt="Atlassian Forge manifest"></a>
  <a href="#try-it-in-jira"><img src="https://img.shields.io/badge/Jira-Cloud-1868DB?style=flat-square" alt="Jira Cloud installation"></a>
  <a href="integration/pact-broker.mjs"><img src="https://img.shields.io/badge/Pact-Broker-8A4FFF?style=flat-square" alt="Pact Broker integration"></a>
  <a href="web/"><img src="https://img.shields.io/badge/JavaScript-F7DF1E?style=flat-square&amp;logo=javascript&amp;logoColor=black" alt="JavaScript panel source"></a>
  <a href="web/src/style.css"><img src="https://img.shields.io/badge/CSS-663399?style=flat-square&amp;logo=css&amp;logoColor=white" alt="Panel styles"></a>
  <a href="#run-locally"><img src="https://img.shields.io/badge/Node.js-24-339933?style=flat-square&amp;logo=node.js&amp;logoColor=white" alt="Node.js 24 setup"></a>
  <a href="https://github.com/captainbishop/rollback-planner/actions/workflows/verify-rollback.yml"><img src="https://github.com/captainbishop/rollback-planner/actions/workflows/verify-rollback.yml/badge.svg?branch=main" alt="Live Pact verification status"></a>
</p>

<p align="center">
  <a href="#try-it-in-jira">Try it in Jira</a> ·
  <a href="#see-a-rollback-check">Live demo</a> ·
  <a href="#when-the-database-changed">Databases</a> ·
  <a href="#what-you-can-do-today">Capabilities</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="#what-each-integration-does">Integrations</a> ·
  <a href="#run-locally">Local setup</a> ·
  <a href="#repo-layout">Repo layout</a> ·
  <a href="#contributing">Contribute</a>
</p>

## See a rollback check

The live check runs three services. Deploy Gate asks Release Review whether someone can deploy, and Release Review gets its decision from Open Policy Agent. All three need to go back a version, and only one of the six possible orders passes.

| If this goes first | What happens |
| --- | --- |
| Deploy Gate | Passes. Release Review and Open Policy Agent can follow, in that order. |
| Release Review | Its older version ignores roles, so the current Deploy Gate lets a viewer deploy. Expected 403 but was 202. |
| Open Policy Agent | Its older version rejects the current Release Review policy. Expected 200 but was 400. |

The workflow starts every version pair and records what happened. A second check runs Release Review and Open Policy Agent through a live Pact Broker. Open a recent successful run to read both reports. [Live checks][checks]

![Rollback Planner recommending Deploy Gate first, with the two conflicts that block the other orders](docs/rollback-orders.png)

## When the database changed

Rolling back a service usually leaves its database on the new schema. If the older version can't use that schema, changing the order won't help.

The live checks include this case. A migration renames a customer's `name` column to `full_name`. Receipts can roll back, but the older Billing still reads `name`, so the app doesn't recommend an order.

![Rollback Planner giving no order because the older Billing fails with the current Customer database schema: no such column: name](docs/database-conflict.png)

When the migration adds `full_name` and keeps `name`, both older versions work and the rollback passes. [Database check](validation/verify-database.mjs)

Your CI report lists the databases that changed, or says that none did. If it does neither, the plan warns the responder to check the schema before rolling back. [Add a database to your report](docs/jira-setup.md#databases)

## What you can do today

| Action | What Jira shows |
| --- | --- |
| Plan a rollback for several services | An order that passes every step, how many of the possible orders pass, and the failed check behind each conflict. |
| Include a changed database | No order if an older version fails with the current schema. A plan carries a warning if the report doesn't say whether a database changed. |
| Include services that stay put | A conflict if a service you aren't rolling back fails with one of the targets. |
| Compare two services with Pact | Contract results for both orders, or for one service against the version still running. |
| Inspect the evidence | Links to your CI run or Pact Broker. The Pact sample includes the original verification and deployment records. |
| Add the plan to the issue | A comment from your Jira account with the steps, results and evidence link. |
| Ask Rovo | The same order, reason and step results as the panel, from the **Rollback Planner** agent. Ask it to add the plan, and Rovo shows you the action to approve before it posts the comment. |
| Open the sample incident | A captured report from this repo's live checks, marked as a sample. It needs no publisher or upload. |
| Review freshness | The capture time and the end of the 30-minute decision window. Missing results and expired reports never produce an order. |

A report can cover up to 12 services and databases, and roll back up to eight of them. The app checks services in pairs, so it won't catch a failure that needs three particular versions running together. The responder decides and carries out the rollback.

## Architecture

[![Test results go into a report for one Jira issue, reach Forge through a Jira attachment or a panel upload, and become a rollback plan on the issue and in Rovo.](docs/rollback-evidence-flow.png?v=d7225298c470)](docs/rollback-evidence-flow.svg?v=d7225298c470)

[Full-size diagram](docs/rollback-evidence-flow.svg?v=d7225298c470) · [Mermaid flow](docs/rollback-evidence-flow.mmd)

- **Collect.** Your CI lists the services, their versions, which ones depend on each other, any database whose schema changed, and the result for each version pair. The command checks the file and creates the report. [CI results](integration/ci-results.mjs) For two services with Pact, the collector reads the deployments and contract results from your broker. It reads the deployments again at the end and stops if either changed. [Pact Broker client](integration/pact-broker.mjs)
- **Publish.** Team CI can attach the issue-bound report to Jira. The configured publisher can also upload it in the panel, which checks the account's Jira issue and attachment permissions before saving the report in Forge. [Jira and CI setup](docs/jira-setup.md)
- **Assess.** Forge reads Jira data with the viewer's permissions and selects the latest report from the configured publisher. The app checks the issue key and 30-minute evidence window, then searches the rollback orders using the recorded pairs. It warns when the report leaves databases out. [Report selection](app/jira-evidence.mjs) · [Service chains](app/chain-planner.mjs) · [Pact pairs](app/planner.mjs)

## Technology stack

| Surface | Implementation |
| --- | --- |
| Jira app | Forge Custom UI, Jira Cloud REST API and Forge storage |
| Rovo | Forge agent, skill, actions and MCP modules |
| Panel | JavaScript and CSS bundled with Vite |
| Evidence | Node.js commands for CI results and Pact Broker records |
| Live verification | GitHub Actions, Pact verifier, Ruby Pact Broker, SQLite and two pinned Open Policy Agent releases |

## What each integration does

- **Your CI** can supply results from contract, integration or smoke tests. Any CI that runs Node.js works. [Use results from your CI](docs/jira-setup.md#use-results-from-your-ci)
- **Pact Broker** records the deployed versions and published verification results. Rollback targets use Git commit IDs or SHA-256 artifact identifiers.
- **Jira and Forge** bind the report to an issue, apply publisher and viewer permissions, and show the plan on that issue. The app writes to Jira only when someone selects **Add to issue** or approves the same action in Rovo.
- **Rovo** answers from the plan on the issue, using the asking user's Jira access. The [rollback-order skill](skills/rollback-order/SKILL.md) tells the agent how to read a plan, and the `rovo:mcp` module offers the read-only tools to custom agents in Rovo Studio. [Ask Rovo](docs/jira-setup.md#ask-rovo)
- **GitHub Actions** produces the demo evidence archive. Teams can also use the publishing workflow to attach reports with a configured Jira service account. [Jira and CI setup](docs/jira-setup.md#connect-pact-broker-and-jira)

## Try it in Jira

1. As a Jira site administrator, [install Rollback Planner][install].
2. Open any Jira issue and add **Rollback Planner** from the issue's apps menu.
3. Select **View sample incident**.

The sample is a report captured by the [live checks][checks]. Use the menu beside it to switch between the three-service plan and the two-service Pact comparison. **Add to issue** posts the plan as a comment, marked as a sample.

If your site has Rovo, open the **Rollback Planner** agent and ask `Show me the sample incident`.

### Check your own issue

1. [Choose a report publisher](docs/jira-setup.md#choose-a-report-publisher). On a test site, you can use your own Jira account.
2. Copy the key of a Jira test issue. [Run the verification workflow](docs/jira-setup.md#run-it-on-github) for that key in a fork, or generate the reports locally.
3. Open **Rollback Planner** on the matching issue as the publisher. Choose **Upload report** and select a report from the unzipped evidence within 30 minutes of capture. `three-service-evidence.json` has the three-service plan, `rollback-evidence.json` has the Pact comparison, and `database-evidence.json` has the schema conflict.

## Run locally

Use Node.js 24 to install, test and build the Forge panel.

```sh
git clone https://github.com/captainbishop/rollback-planner.git
cd rollback-planner
npm ci
npm test
npm run build
```

Generate a fresh report with the bundled verifier on Linux or Ubuntu on WSL. It starts the broker and the three services, checks a database migration, then writes the reports and source records to its output directory. Use your Jira test issue key in the command. [Verification prerequisites](docs/jira-setup.md#run-it-locally)

```sh
bash validation/run.sh YOUR-123
```

To deploy an independent copy or connect your team's CI or broker, follow the [Jira and CI setup guide](docs/jira-setup.md).

## Repo layout

| Path | Contents |
| --- | --- |
| [app/](app/) | Report validation, evidence expiry and rollback evaluation |
| [integration/](integration/) | CI results, Pact Broker client and Jira publishing |
| [src/](src/) and [manifest.yml](manifest.yml) | Forge entry points, resources and permissions |
| [skills/](skills/) | Rovo skill for finding a rollback order |
| [web/](web/) | Jira panel, responsive styles and publisher settings |
| [scripts/](scripts/) | Commands that create and publish reports |
| [test/](test/) | Order search, expiry, issue binding and input checks |
| [validation/](validation/) | Live checks for three services and a database migration, with a Pact Broker |
| [.github/workflows/](.github/workflows/) | Build, live verification and evidence publishing |
| [docs/](docs/) | Setup, architecture and screenshots |

## Contributing

Review the [contribution guide](CONTRIBUTING.md) for setup and verification. Report a vulnerability through the [private reporting route](SECURITY.md). The [privacy policy](https://gist.github.com/captainbishop/f0a5ede4d4183a55ac90ffbada1c1773) describes what the app stores and who can see it.

[checks]: https://github.com/captainbishop/rollback-planner/actions/workflows/verify-rollback.yml
[install]: https://developer.atlassian.com/console/install/d26076d3-c22a-425d-9c7a-29e82e9481bf?signature=AYABeMW6oqFVfju44AOGi8cOhx0AAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBjx4I4n3nRfDZ2UGqM7A%2B7wAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDIzzHkha4iwctWuWiQIBEIA7lkcQIdcoLAqMQZnjK1H9SWsdyWD6kqnULpiUCHJ6g0ipiRbf76NMod0mgqb5mPNuilCM%2Bb7BCR5X6M8AB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgFK2dmJ4q%2F4OHkOgC4O1R0YAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQM%2ByXTsiakHtOmfoDEAgEQgDsfJWDlrVcRh83pmTTxCPHVgZ6%2FP6yPqRR%2BE1hS8JTzvl9AKukiG%2BpSo4BGwutU5Hh0C1QptoiKQgPclgAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAW1z5an8xP8L%2BeZvsV0RDfgAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAxq%2F6S%2B53tVmL5e4QsCARCAO1t2FVUc%2BCdSLkie5M18AzHOu%2FxWOplZVTYfAkal7c2RQW5yGWIRobBSPlLHIP2d%2FA3YjozzMhOg%2BMQrAgAAAAAMAAAQAAAAAAAAAAAAAAAAAJGct1AwYmQyJWUNFHTtZt3%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADL8bHboO18jOPhvjVRp6%2FE1DES9QGsGWWSQBU0eEnXHvi6twBX8urHEOFUqcPGcAmHEjTAZKQMUODpG6janY7aeWe4%3D&product=jira
