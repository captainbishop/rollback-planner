# Run Rollback Planner in Jira Cloud

Use a Jira test issue where the configured publisher can add attachments and the reviewer can view the issue. For the included demo, GitHub or the local verification runner starts the three services and a Pact Broker. To connect your team's deployments, use an environment recorded by your CI pipeline.

## Install the Forge app

To use the published app, follow [Try it in Jira](../README.md#try-it-in-jira) and continue to **Choose a report publisher** below. The steps in this section are for deploying from source.

1. Use a Forge-supported Node.js version. On Node 24, Forge CLI 16 requires 24.22.1 or newer.
2. Install the project and Forge CLI, then sign in locally with your Atlassian account. On the [Atlassian API tokens page](https://id.atlassian.com/manage-profile/security/api-tokens), create a token with scopes and select **Forge**. Enter it at the Forge CLI prompt.

   ```sh
   npm ci
   npm run build
   npm install --global @forge/cli@16
   forge login
   ```

3. The manifest contains the registered Rollback Planner app ID. Maintainers with access to that app can deploy directly. To deploy an independent copy under your own developer account, run `forge register "Rollback Planner"` once in your copy.
4. Deploy and install Rollback Planner on your Jira Cloud site.

   ```sh
   forge deploy --environment development
   forge install --environment development --product jira --site YOUR_SITE.atlassian.net
   ```

### Deploy from GitHub Actions

Maintainers can deploy with the **Deploy to Forge** workflow. In the repository's Actions settings, add the secrets `FORGE_EMAIL` and `FORGE_API_TOKEN`, and the variable `FORGE_SITE` with your site's address, such as `YOUR_SITE.atlassian.net`. The workflow runs the three-service checks and the live Pact Broker checks, then tests, builds and deploys the app and updates the installation on that site. A failed check stops the deployment. If you change the app's permissions, select **new_permissions** to approve the new major version.

To test the Rovo agent, select **demo_site** when you run the workflow. It installs the app on your Forge [demo site](https://developer.atlassian.com/platform/forge/provision-a-demo-development-site/), which includes Rovo, and creates that site if you don't have one.

## Choose a report publisher

1. As a Jira administrator, open **Apps → Manage your apps** to reach **Connected apps** in Atlassian Administration.
2. Search for **Rollback Planner** under **Installed apps**. Open the row's **Actions** menu and select **Configure**.
3. For a test, click **Use my Jira account**. For automated uploads, enter the publisher's account ID from the `accountId` field of its [Jira profile response](https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-myself/#api-rest-api-3-myself-get).
4. Click **Save publisher**. Open a Jira test issue, choose **Rollback Planner**, and grant the app access if prompted.

The publisher setting applies to the current Jira site. If you also installed a development copy on that site, set the publisher in each copy.

## Reproduce the Codegeist demo

### Run it on GitHub

Open **Actions → Verify rollback checks** to inspect a recent successful run. The run summary shows the Pact results and the recommended order for the three services. The evidence archive contains three reports:

| File | What it covers |
| --- | --- |
| `three-service-evidence.json` | Deploy Gate, Release Review and Open Policy Agent, with a result for all eight version pairs |
| `rollback-evidence.json` | Release Review and Open Policy Agent, from the live Pact Broker |
| `database-evidence.json` | Receipts and Billing, tested against a SQLite database after a migration renames a column |

The original Pact Broker responses are in `records/`. Sign in to GitHub to download the archive within seven days of the run. Generate a fresh report when you want to load one into Jira.

To try the result in Jira, run the workflow in a repository where you have write access. You can fork this repo and enable Actions on your fork. Choose **Run workflow**, enter your Jira test issue key, and choose the report scope. The scope only changes the Pact report. Select `both` to compare orders, `consumer` for Release Review only, or `provider` for Open Policy Agent only. The other two reports don't change.

Download and unzip the evidence archive. Open **Rollback Planner** on the matching Jira issue as its configured publisher, select **Upload report**, and choose one of the reports within 30 minutes of the run. The panel's **Open CI run** link opens the run that produced the report. Checks that run after a push use `VERIFY-1` as their report key.

### Run it locally

On x86-64 Linux or Ubuntu on WSL, use Node.js 24, npm, Ruby 3.3 with RubyGems and development headers, a C build toolchain, OpenSSL, and curl. The verification runner installs Pact, runs an isolated Pact Broker, and downloads the two checksum-pinned Open Policy Agent releases.

```sh
bash validation/run.sh YOUR-123
```

Use the key of your own Jira test issue. The runner prints the output directory after the checks complete. Sign in with the saved publisher account, open **Rollback Planner** on that issue, and click **Upload report**. Choose one of the three reports within 30 minutes of generating it. The panel refreshes after the upload.

For three services, the panel recommends **Deploy Gate first**. **Why the order matters** shows the failed check that blocks each of the other orders.

In the database report, the older Billing reads a column that the migration renamed, so the panel doesn't recommend an order.

In the Pact report, Open Policy Agent 0.37.2 rejects the newer Release Review policy. The earlier policy passes against both releases. The panel recommends **Release Review first** and shows the expected and actual HTTP status codes for the failed step. Expand **View step evidence** and select **View Pact verification** to read the captured response inside Jira. The verification and deployment records are also available in `records/` after the runner exits.

With the default Pact report, change **Rollback scope** to **Open Policy Agent only** to see the failed pairing with the currently deployed Release Review version. Choose **Release Review only** to see its target pass against the current Open Policy Agent. To generate a Pact report that covers just one service, append `consumer` or `provider` to the command above. The panel opens to that service.

## Use results from your CI

Any test that runs one version of a service against one version of another can supply evidence. Save the results in a JSON file:

```json
{
  "environment": "production",
  "services": [
    { "name": "Checkout", "current": "4.2.0", "target": "4.1.3" },
    { "name": "Payments", "current": "2.8.0", "target": "2.7.5" },
    { "name": "Invoices", "current": "1.9.1" }
  ],
  "dependencies": [
    { "consumer": "Checkout", "provider": "Payments" },
    { "consumer": "Invoices", "provider": "Payments" }
  ],
  "databases": [
    { "name": "Orders database", "schema": "0042_add_status", "usedBy": ["Checkout"] }
  ],
  "checks": [
    {
      "consumer": "Checkout", "consumerVersion": "4.2.0",
      "provider": "Payments", "providerVersion": "2.7.5",
      "result": "fail",
      "detail": "POST /charges returned 422",
      "url": "https://ci.example.com/runs/381"
    },
    {
      "consumer": "Checkout", "consumerVersion": "4.1.3",
      "provider": "Orders database", "providerVersion": "0042_add_status",
      "result": "pass"
    }
  ]
}
```

- Leave out `target` for a service that stays on its current version. The planner still checks it against the services that move.
- List every dependency, even if you don't have results for it. A pair without a result shows as unknown, so the app won't recommend an order that relies on it.
- For each dependency, test the combinations a rollback can reach: current with target, target with current, and both targets.
- Use fixed versions such as release numbers, commits or digests. Labels such as `latest` are rejected.
- List each database whose schema changed in the release. See [Databases](#databases).
- `result` is `pass`, `fail` or `unknown`. `detail` and `url` are optional.

### Databases

Rolling back a service usually leaves its database on the new schema. If the older version can't use that schema, no rollback order will help.

- Give each changed database a name, its current schema version, such as the latest migration ID, and the services that use it.
- For each of those services, run the target version's tests against the current schema. Add the result to `checks`, with the database as the provider.
- If no database changed, use `"databases": []`.
- If you leave `databases` out, the plan still shows an order. It carries a warning in the panel, the Jira comment and Rovo, because the app can't tell whether a database changed. Reports from Pact Broker always carry it.
- If the schema is going back too, list the database under `services` with its current and target versions, and test it like any other service. The app can't tell whether undoing a migration would lose data.

### Create the report

Read the current versions in the same CI job, then create the report. With `--publish`, the command attaches it to the Jira issue using the [Jira settings below](#connect-pact-broker-and-jira). Without it, the command saves `rollback-evidence.json` for you to upload in the panel.

```sh
JIRA_ISSUE_KEY=OPS-42 npm run evidence:results -- results.json --publish
```

## Connect Pact Broker and Jira

Set the following GitHub Actions variables. For a local run, provide the same settings through your environment.

| Setting | Value |
| --- | --- |
| `PACT_BROKER_URL` | HTTPS base URL of your Pact Broker or PactFlow account |
| `PACT_ENVIRONMENT_ID` | UUID of the environment recorded by your deployment pipeline |
| `PACT_CONSUMER` | Pacticipant name of the API consumer |
| `PACT_PROVIDER` | Pacticipant name of the API provider |
| `JIRA_BASE_URL` | Jira Cloud site origin |
| `JIRA_CI_SCOPED_TOKEN` | Set to `true` when the Jira publisher uses a scoped API token |

Store `PACT_BROKER_TOKEN` as a secret with read access to the deployment and verification records. Store `JIRA_CI_EMAIL` and `JIRA_CI_API_TOKEN` as secrets for the account saved as the report publisher. Restrict that account to the intended issue or project through Jira permissions.

For a scoped publisher token, select **Jira** when creating the token. Use the attachment endpoint's documented scopes. The publisher resolves the Cloud ID from the configured site and sends the token to Atlassian's scoped-token API. [Jira attachment permissions and scopes](https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-issue-attachments/#api-rest-api-3-issue-issueidorkey-attachments-post)

Run **Rollback evidence** from the trusted workflow branch. Supply the Jira issue key and at least one rollback target exactly as it was published to Pact Broker. Enter both targets to compare the two orders. Leave a target blank to keep that service on its current version. Both services need a current deployment in the selected environment. Each supplied target needs a past deployment on the same application instance.

For a local CI operator, set `JIRA_ISSUE_KEY` and set `PACT_CONSUMER_TARGET`, `PACT_PROVIDER_TARGET`, or both. Run `npm run evidence` to query the broker and inspect the results. Run `npm run evidence -- --publish` to collect again and attach the resulting report directly to that Jira issue.

For automated publishing, the Jira attachment author identifies the trusted source. A report uploaded through the panel is stored by the app and is visible to Jira users who can view the issue. Rollback Planner uses the latest upload from the site's trusted publisher, checks that the report belongs to the issue, and expires it 30 minutes after capture.

When Pact records an HTTP status mismatch, the collector can include the expected and actual status codes in the Jira report. The full team verification stays in Pact Broker and opens from **View step evidence**.

## Add the plan to the issue

Select **Add to issue** to post the plan as a comment from your own Jira account. It includes the order, each step's result, the evidence link and the time the evidence expires. The app reads the report again before posting and stops if a newer one has arrived.

## Ask Rovo

On a site with Rovo, open the **Rollback Planner** agent in Rovo Chat. Ask `Which service should I roll back first on OPS-42?` with your own issue key. The agent reads the same report as the panel and returns the order, the reason and the result of each step. If the evidence is missing or expired, it says that no order is verified.

To try the agent before you have a report, ask `Show me the sample incident`.

To save the answer, ask `Add the rollback plan to OPS-42`. Rovo shows you the action first. After you select **Confirm selected**, it posts the same comment as the **Add to issue** button, from your account.

You can also add the app's tools to your own agent in Rovo Studio. `get-rollback-plan` takes an issue key, and `get-sample-rollback-plan` returns the sample. Both are read-only.

## Get a fresh report

Collect a new report after any deployment changes or when the panel says the report has expired. Use the Jira issue key shown on the incident.

- If your team publishes from CI, run **Rollback evidence** with the issue key and the target versions. Select **Reload report** on the Jira issue after the workflow finishes.
- If you're using the [bundled verification](#reproduce-the-codegeist-demo), run it again with the matching issue key. Open the panel as the configured publisher and upload the new report. The 30-minute window starts when the collector captures the evidence.

If a step shows **Unknown**, run a test for that exact version pair before collecting another report. With Pact, publish the verification to your broker. Expired reports no longer display a rollback order.

## Check your setup

- If you use Pact Broker, confirm the two current deployments and the rollback targets you supplied.
- Publish a report and open **Rollback Planner** on the matching Jira issue. Confirm each result matches your CI run or the published Pact verification for that exact version pair.
- For a Pact report, expand **View step evidence**. A report from your team's broker links to its verification and deployment records. The bundled verifier captures copies you can inspect after the broker stops.
- In a Jira issue without a report from the configured publisher, confirm the panel shows **No report on this issue**.

If you distribute your own copy, deploy it to the production Forge environment and enable [Forge app sharing](https://developer.atlassian.com/platform/forge/distribute-your-apps/#start-sharing-your-app). Test that installation link on a second Jira site and configure the publisher for that site.
