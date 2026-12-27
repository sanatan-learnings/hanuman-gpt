# Operational observability

Issue [#55](https://github.com/sanatan-learnings/hanuman-gpt/issues/55) uses the
existing Cloudflare views, structured Worker events, best-effort browser reports
and an enabled failure monitor. Production deployment and automatic notification
dispatch are verified. See the [verification record](../evidence/issue-55/README.md)
for the evidence, test scope and completion status.

## Open Cloudflare

Open [Cloudflare Observability](https://dash.cloudflare.com/?to=/:account/workers-and-pages/observability),
sign in and select the account that owns Hanumanji.ai. Select **hanumanji-api →
Observability → Overview**. Account membership and appropriate permissions are
required; the README link grants no access.

Use Query Builder to discover the event fields and run the views below. Save each
query and record its account-only URL in the deployment checklist. Cloudflare's
[Query Builder documentation](https://developers.cloudflare.com/workers/observability/query-builder/)
covers counts, percentile aggregations and shared saved queries.

## Event contract

Application events are JSON objects with `schema_version: 1`. Application logs
never include prompts, questions, answers, retrieved verses, credentials, raw
exceptions, URLs, IP addresses or persistent visitor identifiers.

| Event / source | Fields and meaning |
| --- | --- |
| `api_request` / `worker` | One completion per API request, including failures. `operation`: `chat`, `query_embedding` or `unknown`; registered `provider` and `model` when resolved; `http_status`, optional `upstream_status`, `duration_ms`, `outcome` and `rate_limit_source`. |
| `index_load` / `browser` | One report per index-load attempt: registered embedding `provider`/`model`, `duration_ms`, `outcome` (`success`/`failure`) and `mode`. |
| `retrieval` / `browser` | One report per started retrieval, even if the later chat request fails. Includes embedding `provider`/`model`, `duration_ms`, `outcome`, `method` (`semantic`, `keyword`, `none`), `reason` and `mode`. |

API outcomes are `success`, `provider_error`, `timeout`, `rate_limited`,
`configuration_error`, `invalid_request` or `internal_error`. `rate_limit_source`
is `provider`, `worker` or `none`. Invalid requests and requests rejected by the
inference limiter before parsing have unresolved fields set to `unknown`; never
attribute them to the configured default model. OPTIONS and telemetry traffic
are excluded from API completion events.

API latency measures application wall time until the response is constructed,
including upstream response-body parsing. Embedding calls, including Bedrock,
have a 45-second default timeout, configurable with `EMBEDDING_TIMEOUT_MS` up to
60 seconds. Chat retains its equivalent `CHAT_TIMEOUT_MS` setting. An upstream
HTTP 200 with invalid content is a `provider_error`, not a successful answer.

For retrieval, keyword reasons distinguish `query_embedding_failed` and
`query_embedding_empty`; semantic retrieval uses `none`. Failed retrieval uses
`method: none`, `reason: retrieval_failed`. An index load failure is a separate
event and prevents starting retrieval, so it is not counted again as a retrieval
failure. Retrieval success describes execution, not relevance or answer quality.

### Browser delivery and limitations

`operational_telemetry_enabled` in `_config.yml` enables reporting; the local dev
configuration disables it by default. Reports go to the configured Worker's
`/telemetry` endpoint. A cached capability GET must return
`{"operational_telemetry":1}` before any POST, so an older deployed Worker never
mistakes telemetry for inference or charges it against the inference limiter.
Capability failure disables reporting for that page visit; no retry loop runs.

The browser sends no cookies or referrer and creates no persistent telemetry
state. Delivery has a two-second deadline and a 60-event page budget. It is never
awaited by guidance, and a reporting failure does not block reading or queries.
Direct-key mode has no Worker endpoint and sends no telemetry.

The endpoint accepts only exact, allowlisted event fields and registered embedding
models. Bodies are capped at 2 KiB, including streamed bodies. Origins are limited
to Hanumanji.ai and its Cloudflare Pages host/previews; localhost origins are
accepted only on a localhost Worker. A separate per-isolate limiter allows 60
reports per IP per minute, with at most 1,024 active rate-limit keys. IPs are used
only in this short-lived limiter and are not logged. This is best-effort abuse
control, not a global quota or authentication boundary; clients can forge reports.

Browser events are client-reported and can be lost, blocked, capped or forged.
Keep them separate from server API events. Fallback rates describe received
reports, not every visitor. These events cover the Ask Hanuman retrieval pipeline,
not the separate search-page experience. Future reranking needs its own event.

## Saved views

Filter every view to the deployed `hanumanji-api` Worker and `schema_version = 1`.
Use the actual indexed attribute names shown by the account's Query Builder.

| Suggested name | Filter / grouping | Measure |
| --- | --- | --- |
| API volume | `source=worker`, `event=api_request`; group by operation/provider/model | Count |
| API latency | API events with `outcome=success`; group by operation/provider/model | Median and P95 of `duration_ms` |
| API failures | API events excluding `success` and `invalid_request`; group by outcome/provider/model | Count; divide by API count over the same window for failure rate |
| Throttling | API events with `outcome=rate_limited`; group by `rate_limit_source` | Count; worker and provider limits remain distinct |
| Index health | `source=browser`, `event=index_load`; group by outcome/provider/model | Counts; failure count / all index-load reports |
| Retrieval health | `source=browser`, `event=retrieval`; group by method/outcome/reason/provider/model | Counts; successful keyword reports / all retrieval reports for fallback rate; failures / all retrieval reports for failure rate |

Save numerator and denominator queries separately if a visualization cannot
calculate a ratio. Use the same filters, sampling and time window for both.
Never divide browser events by server requests or use all Cloudflare invocations
as the denominator: that includes capability checks, telemetry and preflights.

## Alert configuration

The production monitor is **Custom SQL · Threshold monitor**, policy ID
`b227a6cc3c7e41dbabe1a0ca74cab598`. In this account, open **Observability →
Monitors**, then select that name. Cloudflare's documentation also calls this
**Alerts → Monitors**; this is separate from the Worker log viewer. Account login
is required. Keep recipient addresses and credentials out of this repository.

| Setting | Verified production value |
| --- | --- |
| Dataset | `logs.workersLogs` |
| SQL time range | Automatic; no timestamp predicate |
| Trigger | Query result `>= 3` |
| Average over | `1m` |
| Run every | Automatic, resolved by Cloudflare to `1m` |
| Repeat notification after | `1h` |
| Delivery | Operator's configured email destination |
| Enabled | Yes |

Paste the complete query into **Custom SQL**:

```sql
SELECT COUNT(*) AS value
FROM logs.workersLogs
WHERE accountTag = 'af86ad0762a15106eea3a63829d709eb'
  AND scriptName = 'hanumanji-api'
  AND attributes['schema_version'] = 1
  AND attributes['source'] = 'worker'
  AND attributes['event'] = 'api_request'
  AND (attributes['outcome'] = 'provider_error'
    OR attributes['outcome'] = 'timeout'
    OR attributes['outcome'] = 'configuration_error'
    OR attributes['outcome'] = 'internal_error'
    OR attributes['outcome'] = 'rate_limited')
```

The query excludes invalid requests and browser reports. Direct comparisons are
intentional: this account rejected `IN` applied to a JSON attribute.

In Automatic mode, Cloudflare supplies a data window spanning the execution
interval. Do not add `timestamp >= ...` to this query: combining it with the
supplied time range produced HTTP 422. **Average over** smooths query results;
it does not independently turn a one-minute count into a 15-minute total. The
current rule detects a burst of at least three bad outcomes in a one-minute
window. A wider window is a tuning choice, not a requirement of #55; change it
explicitly and verify its semantics before describing it as a longer total.
See [Monitors](https://developers.cloudflare.com/notifications/monitors/).

A saved query is not an alert. The public notification-policy API supports this
monitor as `alert_type: custom_analytics`, with `source: ["sql_api"]`, the SQL in
`selectors`, and threshold/execution settings in `filters`. Inspect the existing
policy before updating it. Listing policies, notification history or saved views
does not require changing production settings. See the
[policy API](https://developers.cloudflare.com/api/alerting/policies/methods/create/).

### Respond and verify

1. Open **Hanumanji — API outcomes** and **Hanumanji — Throttling** for the alert
   period. Check provider/model and outcome; distinguish upstream throttling from
   the Worker's inference limiter, configuration errors and timeouts.
2. Check provider status/quota or Worker configuration as appropriate. Do not copy
   credentials, questions, answers or raw upstream exceptions into an issue.
3. Re-run the failure query over the current window. Confirm its count falls below
   three after the failure stops. A zero count verifies the query window has
   cleared; it does not prove a recovery email was sent.

For deliberate alert tests, use a temporary Worker and a copied monitor scoped to
that Worker. Keep the production predicates and threshold unchanged. First emit
success events and confirm they are stored but excluded, then emit controlled
failure events until an automatic notification is recorded. Stop emission and
confirm the count returns to zero. Remove both temporary resources and verify
production settings are unchanged. Never intentionally throttle production users
or add a test switch to the production Worker.

Allow for processing delay: the verified test took about six minutes from monitor
creation to email dispatch, including about three minutes between the recorded
condition and dispatch. These observations are not a delivery-time guarantee.
A short preview or a two-minute wait cannot establish that scheduling failed.
Use a fixed test deadline, ensure cleanup has network access, and confirm deletion
explicitly. A manual **Test** email proves delivery only: Cloudflare's fixture
reported `4 > 3.5`, independently of the actual configured `>= 3` threshold.

Notification history uses dashed policy IDs while the policy API returns IDs
without dashes. Normalize them before matching records. Record the query result,
configured threshold and dispatch timestamp; keep recipient addresses and full
email bodies private.

## Sampling, retention and rollout

`wrangler.toml` enables stored Workers Logs with sampling `1` (all invocations),
disables automatic invocation logs, and redacts query strings. Production settings
were checked after deployment. Cloudflare still supplies platform metadata;
this is distinct from the application fields. Do not add request bodies to logs.

The account's plan, current ingestion limit and effective sampling status are
recorded in the [verification record](../evidence/issue-55/README.md). Cloudflare's
[Observability pricing](https://developers.cloudflare.com/observability/pricing/)
documents seven-day default retention. On Free, new ingestion stops at the daily
limit and resumes at 00:00 UTC; existing stored data remains available until it
expires. There is no external export or longer-lived store in this implementation.
Check **Observability → Usage / Plans** after plan changes and use the
[usage-limit API](https://developers.cloudflare.com/api/observability/usage-limit/methods/get/)
to inspect the account's effective limit and sampling. A configured Worker sample
rate of `1` does not override account-level ingestion limits.

Deploy the Worker before publishing the browser update when possible. The
capability check protects either release order. If rolling back the Worker,
reload guidance to clear its cached capability result. Set
`operational_telemetry_enabled: false` and rebuild the site to stop browser
reports; Worker API events remain independent of that switch.

## Saved account views

Open **Observability → Queries** in the Hanumanji.ai account and select these
names. IDs identify the existing saved queries; login and account access are
required. The README's Observability Dashboard link opens the authenticated
Cloudflare dashboard.

| Saved query | ID |
| --- | --- |
| Hanumanji — API volume | `a1d9o7bjh6phigpi4dqmgq9z` |
| Hanumanji — API latency | `wjmn1lzd058yx3oay3ehm60g` |
| Hanumanji — API outcomes | `c4p31zuhr6jqftmq015yvb1g` |
| Hanumanji — Throttling | `ol0e2u8pq5hf4cf9ayl4kek9` |
| Hanumanji — Index health | `89lgn6ex03x1l7oxzl630ru2` |
| Hanumanji — Retrieval health | `ck9sf6dch9f3hklxv0ohhmph` |

All filter to `$metadata.service = hanumanji-api` and `schema_version = 1`.
API outcomes includes successes and failures for consistent denominators.

## Verification and completion

Run the focused offline instrumentation checks without provider calls:

```bash
node --test tests/operational-worker.test.mjs tests/operational-client.test.mjs
```

These cover safe event fields, timeout/error attribution, separate inference and
telemetry quotas, capability checks, report validation and reporting isolation.
For broader code changes, use the [validation guide](validation.md). Offline mocks
do not establish that events were stored or notifications dispatched; use the
[deployed verification record](../evidence/issue-55/README.md) for those checks.

The verified production version is `3705d0db-32b1-4f15-ac56-7c6670ae8952`, deployed
from commit `db45ceca3345e0674195f664266b57cb1ae79617` and checked on 2026-12-25
UTC. The browser was checked against that Worker on the live guidance page.
Recheck this record when deploying a different version.

Reranking instrumentation remains conditional on adding that feature under #49.
