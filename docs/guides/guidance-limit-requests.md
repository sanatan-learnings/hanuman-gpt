# Private Guidance limit requests

Guidance has a **Request a higher daily limit** form. Visitors do not need a GitHub account. The form collects a daily allowance (10, 20 or 50), duration (1, 7 or 30 days), a short reason, optional reply email and consent. The server derives the opaque browser/IP Support ID and includes it only in the issue in **sanatan-learnings/hanuman-gpt-support**. It is not displayed in the page or returned by the public allowance endpoint. Requests never grant access automatically.

## Credentials and activation

The support repository must be private with Issues enabled. The destination is fixed server-side; a visitor cannot specify another repository, issue title or Support ID. Before every issue creation, the server checks the repository's privacy using GitHub's metadata endpoint and refuses to post if it is public or inaccessible.

Create a dedicated [fine-grained GitHub token](https://github.com/settings/personal-access-tokens/new) with:

- Resource owner: `sanatan-learnings`.
- Repository access: **Only select repositories → hanuman-gpt-support**.
- Repository permissions: **Issues → Read and write**, plus GitHub's implicit **Metadata → Read** permission.
- An appropriate expiration date; approve it in organization settings if required.

Store the token as `GUIDANCE_REQUESTS_GITHUB_TOKEN` using Wrangler's interactive secret prompt. Do not reuse an administrator's broad CLI token or put credentials in frontend configuration. See [GitHub's token guidance](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens) and [issue creation permissions](https://docs.github.com/en/rest/issues/issues#create-an-issue).

Create a managed Cloudflare Turnstile widget for `hanumanji.ai` and the controlled preview hostnames where the form will be tested. Store its secret and site key with the following names. The site key is public and can alternatively be a Worker runtime variable. The widget is loaded only when the visitor opens the form.

```bash
wrangler secret put GUIDANCE_REQUESTS_GITHUB_TOKEN
wrangler secret put GUIDANCE_REQUESTS_TURNSTILE_SECRET
wrangler secret put GUIDANCE_REQUESTS_TURNSTILE_SITE_KEY
wrangler deploy --dry-run
wrangler deploy --keep-vars
```

Deploy the matching frontend through the normal PR flow. Existing quota and provider credentials remain unchanged. When the three intake settings are absent, Guidance itself still works; the form explains that requests are temporarily unavailable and disables submission. Use `.dev.vars.example` for local setup. Never commit real values.

The backend validates Turnstile with Cloudflare's Siteverify service, including the `guidance-limit-request` action and the exact submitting page hostname. Tokens are single-use and expire after five minutes. See [server-side validation](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/). A client flag cannot replace verification.

## Review and approval

1. Review the request issue in the private support repository. It contains the requested allowance, duration, reason, optional email, request ID and internal Support ID.
2. Decide whether to grant it. Use the existing [admin exception CLI](guidance-quotas.md#admin-exceptions) with the internal Support ID, your approved limit, reason and expiry.
3. Close the support issue with the decision. If an email was supplied, you may reply manually through your usual contact process; the app does not send email.
4. The visitor can click **Check allowance** to see the effective limit. Their browser and network must still match the request. No private issue URL or internal identifier is shown to them.

Keep request details in the private repository and restrict its collaborators. Closing an issue does not delete its optional email or reason; handle retention according to the support repository's policy. Never paste these details into a public issue.

## Abuse controls, retries and storage

The endpoint is `POST /quota/requests`. It accepts at most 8 KiB of JSON and bounds every field. It requires consent, validates the origin, uses a honeypot and validates Turnstile before calling GitHub. The Support ID comes from the same server-owned browser/IP derivation as the quota, not from submitted JSON.

The existing SQLite Durable Object admits at most one confirmed or unconfirmed request per browser/IP in 24 hours. Reservations are atomic, so concurrent submissions cannot create multiple issues. A retry of a confirmed request ID returns its existing confirmation without another issue. Explicit GitHub 4xx rejections allow at most three attempts in 24 hours, separated by five minutes. A network failure or ambiguous GitHub failure retains the reservation rather than risking a duplicate issue; an administrator can locate the request ID in the support queue. A successful HTTP 201 is required before the form reports success.

Request IDs, state, retry timestamps and attempt counts are retained in the quota object for up to 24 hours and cleaned up by its alarm. Reasons and email addresses are only sent to GitHub: they are not saved to local storage, quota records, inference telemetry or application logs. Support requests consume no Guidance questions. GitHub and verification errors are normalized and never relay provider responses or credentials to the visitor.

## Validation

```bash
node --test tests/*.test.mjs
wrangler deploy --dry-run --outdir /tmp/hanuman-quota-build
GUIDANCE_TEST_MINIFLARE=/path/to/miniflare node scripts/test-guidance-quota.mjs /tmp/hanuman-quota-build/entry.js
```

The real-runtime script uses SQLite with mocked GitHub, verification and model calls, and verifies the issue body, server-derived key, no quota consumption, deduplication and persistence across restart. The browser regression in [the quota guide](guidance-quotas.md#validation) also exercises form success, throttling, consent, clearing private fields after success, no private local-storage retention, hidden Support IDs, and desktop/mobile Hindi rendering. Use real Turnstile and a clearly marked test request only after deployment credentials are configured.
