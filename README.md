<p align="center"><img src="docs/banner.png" alt="Rollback Planner for Jira" width="100%" /></p>

<p align="center">
  <a href="#assess-a-rollback">Use the planner</a> ·
  <a href="docs/jira-setup.md#reproduce-the-codegeist-demo">Reproduce the demo</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="docs/jira-setup.md">Jira setup</a> ·
  <a href=".github/workflows/evidence.yml">CI workflow</a>
</p>

# Rollback Planner for Jira

Rollback Planner helps a responder decide which service to roll back from inside a Jira issue. It reads recorded deployments and Pact contract checks for the versions that would run together.

## Assess a rollback

Open **Rollback Planner** on an issue with a fresh report from the site's trusted publisher. Use **Rollback scope** to choose the question:

- **Both services** compares both sequences. When exactly one passes every contract check, the panel shows it first and explains what happened in the reverse sequence.
- **One service only** checks that service's target version against the other service's current deployment. The version table shows which deployment stays in place.

Expand **View step evidence** for full version identifiers and source records. The expiry time above the assessment tells you when to collect another report.

![Rollback Planner comparing both sequences using a local Pact Broker verification run](docs/rollback-panel.png)

## Connect a live environment

Use Node.js 24 and a Pact Broker or PactFlow account with read access. Configure one environment where your pipeline records deployments for a consumer and provider. Both rollback versions must have deployment history in that environment. The collector expects Git commit IDs or SHA-256 artifact identifiers as the Pact version numbers.

```sh
npm ci
npm test
npm run build
```

Follow [Jira and CI setup](docs/jira-setup.md) to configure the connector and attach a live report. In the Jira panel, expand **View step evidence** to inspect the verification and full version identifiers.

## How it works

| Layer | Location | Role |
| --- | --- | --- |
| Pact Broker | [integration/pact-broker.mjs](integration/pact-broker.mjs) | Reads recorded current and historical deployments and exact consumer–provider verification results. |
| Evidence pipeline | [scripts/evidence.mjs](scripts/evidence.mjs) | Reads the broker and optionally attaches an issue-bound report as the configured CI account. |
| Planner and Forge resolver | [app](app) · [src](src) | Compare the two orders using the latest report uploaded through the panel or attached by the site's trusted publisher. |
| Jira panel | [web](web) | Shows both orders and the evidence for each step. |
| Input checks | [test](test) | Check that missing source configuration and invalid reports cannot yield a verdict. |

Results describe the two services and the deployment state recorded in Pact Broker at capture time. The collector re-reads current deployments after checking the version pairs and rejects the run if either changed. Pact verification covers published contracts. Reports expire after 30 minutes, and missing or contradictory results show **Unknown**.

## Verify against Jira Cloud

Run the [verification steps](docs/jira-setup.md#verify-the-journey) in a Jira test issue using genuine deployment and verification records. The Forge manifest and empty state can be checked locally. The complete flow requires a Forge login and access to the selected broker.
