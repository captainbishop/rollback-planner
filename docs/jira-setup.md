# Run Rollback Planner in Jira Cloud

Use a Jira test issue where the configured publisher can add attachments and the reviewer can view the issue. Choose a Pact Broker environment with real deployments recorded by your CI pipeline. The collector reads the broker and writes one Jira attachment when automated publishing is enabled.

## Install the Forge app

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

## Choose a report publisher

1. As a Jira administrator, open **Apps → Manage your apps** to reach **Connected apps** in Atlassian Administration.
2. Search for **Rollback Planner** under **Installed apps**. Open the row's **Actions** menu and select **Configure**.
3. For a test, click **Use my Jira account**. For automated uploads, enter the publisher's account ID from the `accountId` field of its [Jira profile response](https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-myself/#api-rest-api-3-myself-get).
4. Click **Save publisher**. Open a Jira test issue, choose **Rollback Planner**, and grant the app's read access if prompted.

The publisher setting applies to the current Jira site. In older development installs, the `TRUSTED_CI_ACCOUNT_ID` environment variable is used until an administrator saves a publisher.

## Reproduce the Codegeist demo

On x86-64 Linux or Ubuntu on WSL, use Node.js 24, npm, Ruby 3.3 with RubyGems and development headers, a C build toolchain, OpenSSL, and curl. The verification runner installs Pact, runs an isolated Pact Broker, and downloads the two checksum-pinned Open Policy Agent releases.

```sh
bash validation/run.sh YOUR-123
```

Use the key of your own Jira test issue. The runner prints the output directory after the checks complete. Sign in with the saved publisher account, open **Rollback Planner** on that issue, and click **Upload report**. Choose **rollback-evidence.json** within 30 minutes of generating it. The panel refreshes after the upload.

The newer Release Review policy is rejected by Open Policy Agent 0.37.2. The earlier Release Review policy passes against both Open Policy Agent releases. The panel recommends **Release Review first**. The output directory includes the actual Pact Broker deployment and verification responses in `records/`. Broker links in the local demo refer to the test runner's local broker. Use the exported responses to inspect the records after the runner exits.

Change **Rollback scope** to **Open Policy Agent only** to see the failed pairing with the currently deployed Release Review version. Choose **Release Review only** to see its target pass against the current Open Policy Agent. Changing scope only reads the existing report.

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

Run **Rollback evidence** from the trusted workflow branch. Supply the Jira issue key and both rollback target versions exactly as they were published to Pact Broker. Each service needs one current deployment in the selected environment and a previous deployment for the rollback target on the same application instance.

For a local CI operator, set `JIRA_ISSUE_KEY`, `PACT_CONSUMER_TARGET`, and `PACT_PROVIDER_TARGET` in the environment. Run `npm run evidence` to query the broker and inspect the statuses without writing to Jira. Run `npm run evidence -- --publish` to collect again and attach the resulting report directly to that Jira issue.

For automated publishing, the Jira attachment author identifies the trusted source. A report uploaded through the panel is stored by the app and is visible to Jira users who can view the issue. Rollback Planner uses the latest upload from the site's trusted publisher, checks that the report belongs to the issue, and expires it 30 minutes after capture.

## Verify the journey

- In Pact Broker, confirm the two current deployments and the two historical rollback versions.
- Publish a report and open **Rollback Planner** on the matching Jira issue. Confirm each result matches the published Pact verification for that exact consumer–provider pair.
- Expand **View step evidence** and follow the deployment and verification links to the original records.
- In a Jira issue without a report from the trusted CI account, confirm the panel shows **Unknown**.

Deploy the verified app to the production Forge environment. Enable [Forge app sharing](https://developer.atlassian.com/platform/forge/distribute-your-apps/#start-sharing-your-app) to create a judge installation link. Verify the link and configure the publisher in a separate sandbox before recording the Codegeist submission.
