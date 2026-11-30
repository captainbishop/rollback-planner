<p align="center"><img src="docs/banner.png" alt="Rollback Planner for Jira" width="100%" /></p>

<p align="center">
  <a href="#try-it-in-jira">Try it in Jira</a> ·
  <a href="https://github.com/captainbishop/rollback-planner/actions/workflows/verify-rollback.yml">Live contract checks</a> ·
  <a href="docs/jira-setup.md#reproduce-the-codegeist-demo">Run the demo</a> ·
  <a href="#how-it-works">Architecture</a> ·
  <a href="CONTRIBUTING.md">Contribute</a>
</p>

# Rollback Planner for Jira

Two rollback orders can end on the same versions and still have different outcomes. During the first step, one service is already on its target version while its peer is still running the current version. Rollback Planner checks that intermediate pairing and the final pairing against recorded Pact contract results, then shows the evidence on the Jira issue.

## Try it in Jira

1. As a Jira site administrator, [install Rollback Planner][install] and [choose a trusted report publisher](docs/jira-setup.md#choose-a-report-publisher). For a test site, you can use your own Jira account.
2. Open a Jira test issue and copy its key. [Generate a fresh report on GitHub](docs/jira-setup.md#run-it-on-github) for that key. The workflow runs its own Pact Broker and both services.
3. As the configured publisher, open **Rollback Planner** on that issue. Choose **Upload report** and select the unzipped `rollback-evidence.json` within 30 minutes of capture.

To inspect a result before installing, open a completed run under [Live contract checks](https://github.com/captainbishop/rollback-planner/actions/workflows/verify-rollback.yml). The run summary shows the outcome at each step. Its downloadable archive includes the report and the Pact Broker responses behind it.

## Assess a rollback

In the included integration run, Release Review sends a policy that the older Open Policy Agent rejects with HTTP 400. Rolling back Release Review first removes that incompatibility. [Inspect the verification run](https://github.com/captainbishop/rollback-planner/actions/runs/46390451364).

| Rollback order | First step, with the peer still on its current version | Second step, with both on their targets |
| --- | --- | --- |
| Release Review first | Passed | Passed |
| Open Policy Agent first | Failed | Passed |

Choose **Both services** to compare those sequences, or select a single service to check just its first step. Expand **View step evidence** for the full version identifiers and source records. When evidence expires or a pairing lacks a conclusive result, the panel shows **Unknown** for the affected assessment. For a GitHub-hosted demo, **Open CI run** leads to the archived records from the temporary broker.

![Rollback Planner showing Release Review first and the failed step in the alternate order](docs/rollback-panel.png)

## How it works

| Location | Responsibility |
| --- | --- |
| [integration/](integration/) | Reads the current and target deployments from Pact Broker, checks exact version pairs, then reads the current deployments again to detect changes during capture. |
| [app/](app/) | Validates reports, enforces the 30-minute evidence window and evaluates each order. |
| [src/](src/) and [manifest.yml](manifest.yml) | Connect the issue panel and site settings to Forge. The resolver checks Jira permissions and the configured publisher before accepting an upload. |
| [web/](web/) | Renders the assessment, deployment versions, step evidence and publisher settings. |
| [scripts/](scripts/) | Collects an issue-bound report and optionally attaches it to Jira from a team's CI account. |
| [test/](test/) and [validation/](validation/) | Check input handling and run the two services against a real Pact Broker. |
| [.github/workflows/](.github/workflows/) | Builds the app, runs the public verification and supports publishing evidence from a configured team environment. |

A passing check covers the published contract for those two versions. The responder decides whether to proceed with the rollback. The app makes no deployment changes.

## Run the project

Use Node.js 24. From the repository root, install dependencies, run the unit tests and build the Forge panel.

```sh
npm ci
npm test
npm run build
```

To connect your team's environment, record both services' deployments in Pact Broker or PactFlow and use Git commit IDs or SHA-256 artifact identifiers as version numbers. The [Jira and CI setup guide](docs/jira-setup.md#connect-pact-broker-and-jira) lists the required variables and publisher credentials.

[Contribution guide](CONTRIBUTING.md) · [Security reporting](SECURITY.md) · [Privacy policy](https://gist.github.com/captainbishop/f0a5ede4d4183a55ac90ffbada1c1773)

[install]: https://developer.atlassian.com/console/install/d26076d3-c22a-425d-9c7a-29e82e9481bf?signature=AYABeMW6oqFVfju44AOGi8cOhx0AAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBjx4I4n3nRfDZ2UGqM7A%2B7wAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDIzzHkha4iwctWuWiQIBEIA7lkcQIdcoLAqMQZnjK1H9SWsdyWD6kqnULpiUCHJ6g0ipiRbf76NMod0mgqb5mPNuilCM%2Bb7BCR5X6M8AB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgFK2dmJ4q%2F4OHkOgC4O1R0YAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQM%2ByXTsiakHtOmfoDEAgEQgDsfJWDlrVcRh83pmTTxCPHVgZ6%2FP6yPqRR%2BE1hS8JTzvl9AKukiG%2BpSo4BGwutU5Hh0C1QptoiKQgPclgAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAW1z5an8xP8L%2BeZvsV0RDfgAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAxq%2F6S%2B53tVmL5e4QsCARCAO1t2FVUc%2BCdSLkie5M18AzHOu%2FxWOplZVTYfAkal7c2RQW5yGWIRobBSPlLHIP2d%2FA3YjozzMhOg%2BMQrAgAAAAAMAAAQAAAAAAAAAAAAAAAAAJGct1AwYmQyJWUNFHTtZt3%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADL8bHboO18jOPhvjVRp6%2FE1DES9QGsGWWSQBU0eEnXHvi6twBX8urHEOFUqcPGcAmHEjTAZKQMUODpG6janY7aeWe4%3D&product=jira
