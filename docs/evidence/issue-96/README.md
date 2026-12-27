# Issue 96: Guidance quota and admin exception validation

Tested on 2026-12-26 from a dedicated branch based on `af679e0` (current main at the start of PR preparation).

## Automated checks

- `node --test tests/*.test.mjs`: **75 passed**, including existing provider, retrieval, telemetry and learning tests. Quota status/admin operations do not inflate inference telemetry; daily rejection events retain the Worker rate-limit classification.
- `wrangler deploy --dry-run --outdir /tmp/hanuman-issue-96-build`: passed with the SQLite Durable Object binding and migration.
- `node scripts/test-guidance-quota.mjs /tmp/hanuman-issue-96-build/entry.js` with Miniflare supplied through `GUIDANCE_TEST_MINIFLARE`: passed against real SQLite storage. Six concurrent submissions accepted five and rejected one. The actual admin CLI inspected usage, granted 20/day, enabled unlimited access, revoked the exception and granted a temporary exception that expired automatically. Usage stayed at seven across revocation, expiry and a runtime restart. Browser/IP isolation and the five administrative audit records were verified. Exactly seven mocked upstream requests ran.
- `bundle exec jekyll build --destination /tmp/hanuman-issue-96-site`: passed, using the repository lockfile with gems installed into a temporary directory.
- `node scripts/test-guidance-quota-browser.cjs` with `GUIDANCE_TEST_SITE` pointing to the built site: passed in headless Chromium. Tested the fifth question's shared embedding/chat ID, remaining usage, disabled submission, reset countdown, second-tab reload, higher/unlimited allowances, revocation, Hindi status, and a mobile Hindi reload with a visible timer and allowance-refresh button.
- `git diff --check`: passed.

The runtime uses disposable local storage and random test credentials. Browser model/index requests are intercepted fixtures, and external browser requests are blocked. These checks did not deploy a Worker or call paid model APIs. The browser regression on built HTML complements the CLI + SQLite integration test; it does not use the same backend instance.

## Deployment requirement

Before rollout, provision `GUIDANCE_QUOTA_SECRET` and `GUIDANCE_QUOTA_ADMIN_TOKEN`, and deploy the Worker using `wrangler.toml` so its Durable Object export and migration are included. Release the matching frontend together. A Pages-only PR preview still points at the currently deployed Worker and cannot establish that the new backend works.

See [Guidance quotas](../../guides/guidance-quotas.md) for reproducible commands and the exception workflow.
