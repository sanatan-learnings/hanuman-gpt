# Guidance daily allowance and exceptions

Guidance allows five accepted questions per browser profile + IP combination per UTC calendar day. The allowance resets at 00:00 UTC. Its status and reset countdown appear above the input in English or Hindi. Status refreshes on load, tab focus, tab activity and every 30 seconds while visible. “Check allowance” picks up an exception grant immediately.

## Deployment

Deploy with the repository's `wrangler.toml` and `workers/entry.js`; deploying the proxy script alone omits the Durable Object export. The `guidance-quota-v1` migration provisions a SQLite-backed `GUIDANCE_QUOTA` binding. See Cloudflare's [SQLite storage documentation](https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/).

Create two independent random secrets (for example, `openssl rand -hex 32` for each), then store them using Wrangler's interactive prompts:

```bash
wrangler secret put GUIDANCE_QUOTA_SECRET
wrangler secret put GUIDANCE_QUOTA_ADMIN_TOKEN
wrangler deploy --dry-run
wrangler deploy
```

Set the quota secrets before enabling the new Worker and release the Worker and frontend together. Old cached clients without browser/question IDs receive a reload instruction. Missing quota storage or the key secret makes model requests fail closed with HTTP 503. For local development, add these values to `.dev.vars` using `.dev.vars.example`, then run `wrangler dev` with the existing model credentials.

Keep `GUIDANCE_QUOTA_SECRET` stable: changing it produces new quota keys, resetting browser/IP allowances and making existing exceptions unreachable. The admin token can be rotated independently. Quotas cover the hosted Worker; user-provided-key mode calls providers directly and has no site-funded daily allowance.

## Admin exceptions

The visitor uses **Request a higher daily limit** in Guidance. The server attaches the opaque browser/IP Support ID to an issue in the private support repository; it is not shown on the page or returned by the public status endpoint. An administrator reads the Support ID from that issue and uses it with the commands below. Moving networks changes the browser/IP combination. A request never grants an exception automatically. See [private request intake](guidance-limit-requests.md) for setup and review.

Set `GUIDANCE_QUOTA_ADMIN_TOKEN` in the administrator's shell environment using your secret manager. Never add it to frontend configuration. Use the helper to inspect current allowance/exception/audit history, grant a daily allowance, grant unlimited daily access, or revoke an exception:

```bash
node scripts/guidance-quota-admin.mjs inspect --url https://YOUR-WORKER.workers.dev --key SUPPORT-ID
node scripts/guidance-quota-admin.mjs set --url https://YOUR-WORKER.workers.dev --key SUPPORT-ID --limit 20 --reason "Approved testing" --expires 2027-02-01T00:00:00Z
node scripts/guidance-quota-admin.mjs set --url https://YOUR-WORKER.workers.dev --key SUPPORT-ID --limit unlimited --reason "Maintainer access"
node scripts/guidance-quota-admin.mjs revoke --url https://YOUR-WORKER.workers.dev --key SUPPORT-ID --reason "Testing complete"
```

Expiry is optional. Daily limits must be integers from 1 to 100,000. Unlimited exceptions still count usage. Changes, expiry and revocation preserve today's usage: revoking unlimited access after eight questions leaves zero of the default five remaining until reset. A previously accepted question may finish its remaining stages even if its exception expires or is revoked. Existing per-IP burst limits (10 model calls/minute) and provider throttling still apply.

The authenticated `POST /quota/admin` endpoint accepts `inspect`, `set` and `revoke` with the same fields (`key`, `limit`, `reason`, optional `expiresAt` as Unix milliseconds). `null` means unlimited. There is no public exception-grant endpoint or client exemption flag. Keep administrative reasons free of personal data. The object retains the latest 100 grant/change/revoke/expiry records for up to 30 days; the shared admin token identifies administrative access, not individual administrators. Audit cleanup uses alarms, and permanent exceptions remain until revoked.

## Counting and retries

The frontend generates one random question ID per submission and sends it on embedding, source-ranking and answer calls. Chat requests use optional `chatStage: "rerank"` for source ranking and `"answer"` for the final answer; omitted stages retain the legacy single-answer behavior. Each question permits one ranking call and one answer call, and ranking cannot run after the answer. The first valid, configured stage atomically consumes one daily slot; each stage can reach a model at most once for that ID in that UTC day. Concurrent admissions share a persistent counter. Invalid payloads, unsupported models and missing provider credentials consume no daily slots.

Once admitted, a question consumes a slot even if an upstream call fails or the visitor closes the tab. A duplicate stage returns HTTP 409 and never calls a model again; submit a new question to retry. Embedding failures may still use the existing keyword-retrieval fallback followed by the question's ranking and answer calls. The browser sends the same UTC `questionDay` on all stages. An admitted question spanning midnight can finish during the next UTC day without consuming another slot. New submissions cannot claim yesterday's allowance.

Public model responses expose `X-Guidance-Quota` with `limit`, `used`, `remaining`, `resetAt`, `serverNow` and optional exception expiry. `limit`/`remaining` are null for unlimited access. A status request (`POST` with `{"type":"guidance_quota"}` and `X-Guidance-Browser`) returns the same metadata and public form configuration without consuming allowance; the Support ID stays server-side. A daily rejection returns HTTP 429, `daily_quota_exceeded` and `Retry-After`. Burst throttling uses `burst_rate_limit_exceeded`; upstream throttling keeps `rate_limit_error`.

The server uses the trusted Cloudflare client IP and a random first-party browser ID to derive an HMAC key. It stores only that opaque key, daily counts, random question IDs/stage flags and exception metadata. Daily counters expire at midnight; question IDs/stage flags expire at the following midnight (up to 48 hours after admission) so overnight questions can finish once. Prompts, answers, raw browser IDs and raw IPs are not stored in the quota object. The browser keeps its ID in local storage; clearing storage, private browsing or another profile creates a new identity. This is a browser/IP allowance, not a verified per-person limit.

## Validation

```bash
node --test tests/guidance-quota.test.mjs tests/chat-worker.test.mjs tests/chat-client.test.mjs tests/embedding-worker.test.mjs
wrangler deploy --dry-run
```

To test the real SQLite Durable Object and the admin CLI together, install Miniflare in a temporary dependency directory and build a local bundle:

```bash
npm install --prefix /tmp/hanuman-quota-deps --no-save miniflare
wrangler deploy --dry-run --outdir /tmp/hanuman-quota-build
GUIDANCE_TEST_MINIFLARE=/tmp/hanuman-quota-deps/node_modules/miniflare node scripts/test-guidance-quota.mjs /tmp/hanuman-quota-build/entry.js
```

This check uses disposable local storage, random test credentials and mocked model responses. It runs the actual admin helper for inspect, higher limits, unlimited access, revocation and expiry, checks browser/IP isolation and audit history, and restarts the runtime to verify usage and ranking/answer replay protection. It requires permission to open localhost listeners, and never deploys to Cloudflare or calls a paid provider. Quota status/admin traffic is excluded from inference telemetry; daily and burst rejections remain Worker rate-limit events.

The optional browser regression uses the actual Guidance HTML/JavaScript with fixture configuration and intercepted API/index responses, independently of Jekyll and the runtime check above:

```bash
npm install --prefix /tmp/hanuman-quota-deps --no-save miniflare playwright
/tmp/hanuman-quota-deps/node_modules/.bin/playwright install chromium
GUIDANCE_TEST_PLAYWRIGHT=/tmp/hanuman-quota-deps/node_modules/playwright node scripts/test-guidance-quota-browser.cjs
```

Set `GUIDANCE_TEST_CHROMIUM` to use an already installed Chromium executable. The check covers the fifth question's shared embedding/ranking/answer ID, lockout/countdown, a second tab, higher/unlimited allowances, revocation and Hindi status text. It saves a fixture screenshot in the OS temporary directory; it does not replace a full Jekyll build.

After building the site, set `GUIDANCE_TEST_SITE` to its output directory to run the same browser check on rendered Guidance HTML and styles, including a mobile Hindi reload. Only the Worker URL is redirected to the intercepted test endpoint; model and index responses remain fixtures.

The tests cover concurrency, replays, UTC resets, durable usage across restarts, separate browser/IP combinations, exception authorization/expiry/revocation, audit history, upstream failures and countdown behavior with clock skew. Also check the visible timer and refreshed allowance across two tabs against a local Worker before deploying.
