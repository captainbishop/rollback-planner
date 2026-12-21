<p align="center">
  <a href="#try-it-in-jira"><img src="docs/banner.png" alt="Rollback Planner for Jira" width="100%"></a>
</p>

# Rollback Planner for Jira

When two dependent services need to roll back during an outage, the on-call engineer has to decide which one goes first. Even if the two target versions work together, the first rollback can leave one service running a version its peer can't work with.

Rollback Planner puts the Pact contract results for both orders on the incident's Jira issue. If only one service needs to roll back, it checks that target against the version still running.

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
  <a href="#what-you-can-do-today">Capabilities</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="#what-each-integration-does">Integrations</a> ·
  <a href="#run-locally">Local setup</a> ·
  <a href="#repo-layout">Repo layout</a> ·
  <a href="#contributing">Contribute</a>
</p>

## See a rollback check

In the live contract check, rolling back Open Policy Agent first leaves the newer Release Review policy running against Open Policy Agent 0.37.2, which rejects it with HTTP 400. Rolling back Release Review first installs the earlier policy while Open Policy Agent is still on its current version. That policy passes against both versions.

| Rollback order | First step, with the peer still on its current version | Second step, with both on their targets |
| --- | --- | --- |
| Release Review first | Passed | Passed |
| Open Policy Agent first | Failed | Passed |

The workflow runs both Open Policy Agent releases and publishes the Pact Broker responses. Open a recent successful run to see the decision and download the original records. GitHub keeps each evidence archive for seven days. [Live contract checks][checks]

![Rollback Planner showing Release Review first and a failed first step in the reverse order](docs/rollback-orders.png)

## What you can do today

| Action | What Jira shows |
| --- | --- |
| Compare both rollback orders | Contract results for the intermediate and final pairings, with a recommendation when just one order passes. |
| Check a single-service rollback | Supply one rollback target to check it against the peer's current version. |
| Inspect a step | Full version identifiers, deployment and verification records, and the expected and actual HTTP status codes when Pact reports a status mismatch. |
| Ask Rovo | The same order, reason and step results as the panel, from the **Rollback Planner** agent. |
| Open the sample incident | A captured report from this repo's live check, marked as a sample. It needs no publisher or upload. |
| Review freshness | The capture time and the end of the 30-minute decision window. Inconclusive pairings and expired reports read **Unknown**. |

Open **View step evidence** to inspect the original Pact verification. Team reports link to their broker. The bundled demo captures the verification so you can read it in Jira.

![Open Policy Agent-only rollback showing the captured mismatch, expected 200 but was 400](docs/failed-step-evidence.png)

A passing result covers the published contract for those versions. The responder decides and carries out the rollback.

## Architecture

[![Rollback evidence flows from Pact Broker to an issue-bound report, reaches Forge through a Jira attachment or a panel upload, and is assessed on the Jira issue.](docs/rollback-evidence-flow.png?v=4b5329631ef4)](docs/rollback-evidence-flow.svg?v=4b5329631ef4)

[Full-size diagram](docs/rollback-evidence-flow.svg?v=4b5329631ef4) · [Mermaid flow](docs/rollback-evidence-flow.mmd)

- **Collect.** The collector checks each supplied target against the peer's current version. When both targets are supplied, it also checks them together. It reads the current deployments again and stops if either changed during collection. [Pact Broker client](integration/pact-broker.mjs)
- **Publish.** Team CI can attach the issue-bound report to Jira. The configured publisher can also upload it in the panel, which checks the account's Jira issue and attachment permissions before saving the report in Forge. [Jira and CI setup](docs/jira-setup.md)
- **Assess.** Forge reads Jira data with the viewer's permissions and selects the latest report from the configured publisher. The app checks the issue key and 30-minute evidence window, then evaluates the rollback from the recorded pairs. [Report selection](app/jira-evidence.mjs) · [Rollback planner](app/planner.mjs)

## Technology stack

| Surface | Implementation |
| --- | --- |
| Jira app | Forge Custom UI, Jira Cloud REST API and Forge storage |
| Rovo | Forge agent, actions and MCP modules |
| Panel | JavaScript and CSS bundled with Vite |
| Evidence | Node.js collector, Pact Broker deployment records and verification matrix |
| Live verification | GitHub Actions, Pact verifier, Ruby Pact Broker and two pinned Open Policy Agent releases |

## What each integration does

- **Pact Broker** records the deployed versions and published verification results. Rollback targets use Git commit IDs or SHA-256 artifact identifiers.
- **Jira and Forge** bind the report to an issue, apply publisher and viewer permissions, and show the assessment on that issue.
- **Rovo** answers from the plan on the issue, using the asking user's Jira access. The `rovo:mcp` module offers the same read-only tools to custom agents in Rovo Studio. [Ask Rovo](docs/jira-setup.md#ask-rovo)
- **GitHub Actions** produces the demo evidence archive. Teams can also use the publishing workflow to attach reports with a configured Jira service account. [Jira and CI setup](docs/jira-setup.md#connect-pact-broker-and-jira)

## Try it in Jira

1. As a Jira site administrator, [install Rollback Planner][install].
2. Open any Jira issue and add **Rollback Planner** from the issue's apps menu.
3. Select **View sample incident**.

The sample is a report captured by the [live contract checks][checks]. You can compare both orders, switch to a single service and open the Pact verification behind each step.

If your site has Rovo, open the **Rollback Planner** agent and ask `Show me the sample incident`.

### Check your own issue

1. [Choose a report publisher](docs/jira-setup.md#choose-a-report-publisher). On a test site, you can use your own Jira account.
2. Copy the key of a Jira test issue. [Run the verification workflow](docs/jira-setup.md#run-it-on-github) for that key in a fork, or generate the report locally.
3. Open **Rollback Planner** on the matching issue as the publisher. Choose **Upload report** and select the unzipped `rollback-evidence.json` within 30 minutes of capture.

## Run locally

Use Node.js 24 to install, test and build the Forge panel.

```sh
git clone https://github.com/captainbishop/rollback-planner.git
cd rollback-planner
npm ci
npm test
npm run build
```

Generate a fresh report with the bundled verifier on Linux or Ubuntu on WSL. It starts the broker, runs both services and writes the report and source records to its output directory. Use your Jira test issue key in the command. [Verification prerequisites](docs/jira-setup.md#run-it-locally)

```sh
bash validation/run.sh YOUR-123
```

To deploy an independent copy or connect your team's broker, follow the [Jira and CI setup guide](docs/jira-setup.md).

## Repo layout

| Path | Contents |
| --- | --- |
| [app/](app/) | Report validation, evidence expiry and rollback evaluation |
| [integration/](integration/) | Pact Broker client and CI source identity |
| [src/](src/) and [manifest.yml](manifest.yml) | Forge entry points, resources and permissions |
| [web/](web/) | Jira panel, responsive styles and publisher settings |
| [scripts/](scripts/) | Collector and optional Jira attachment publisher |
| [test/](test/) | Decision, expiry, issue binding and input checks |
| [validation/](validation/) | Live broker and service verification |
| [.github/workflows/](.github/workflows/) | Build, live verification and evidence publishing |
| [docs/](docs/) | Setup, architecture and screenshots |

## Contributing

Review the [contribution guide](CONTRIBUTING.md) for setup and verification. Report a vulnerability through the [private reporting route](SECURITY.md). The [privacy policy](https://gist.github.com/captainbishop/f0a5ede4d4183a55ac90ffbada1c1773) describes what the app stores and who can see it.

[checks]: https://github.com/captainbishop/rollback-planner/actions/workflows/verify-rollback.yml
[install]: https://developer.atlassian.com/console/install/d26076d3-c22a-425d-9c7a-29e82e9481bf?signature=AYABeMW6oqFVfju44AOGi8cOhx0AAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBjx4I4n3nRfDZ2UGqM7A%2B7wAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDIzzHkha4iwctWuWiQIBEIA7lkcQIdcoLAqMQZnjK1H9SWsdyWD6kqnULpiUCHJ6g0ipiRbf76NMod0mgqb5mPNuilCM%2Bb7BCR5X6M8AB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgFK2dmJ4q%2F4OHkOgC4O1R0YAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQM%2ByXTsiakHtOmfoDEAgEQgDsfJWDlrVcRh83pmTTxCPHVgZ6%2FP6yPqRR%2BE1hS8JTzvl9AKukiG%2BpSo4BGwutU5Hh0C1QptoiKQgPclgAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAW1z5an8xP8L%2BeZvsV0RDfgAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAxq%2F6S%2B53tVmL5e4QsCARCAO1t2FVUc%2BCdSLkie5M18AzHOu%2FxWOplZVTYfAkal7c2RQW5yGWIRobBSPlLHIP2d%2FA3YjozzMhOg%2BMQrAgAAAAAMAAAQAAAAAAAAAAAAAAAAAJGct1AwYmQyJWUNFHTtZt3%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADL8bHboO18jOPhvjVRp6%2FE1DES9QGsGWWSQBU0eEnXHvi6twBX8urHEOFUqcPGcAmHEjTAZKQMUODpG6janY7aeWe4%3D&product=jira
