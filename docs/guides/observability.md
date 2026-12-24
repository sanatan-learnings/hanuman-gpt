# Operational observability

Issue [#55](https://github.com/sanatan-learnings/hanuman-gpt/issues/55) uses the
existing Cloudflare dashboard, structured Worker events and best-effort browser
reports. The repository supplies instrumentation and log configuration. Deployment,
saved account queries, alert delivery and production verification are tracked
separately. The account views have now been created; merging the code alone does
not complete #55. See the account setup record below.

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

Start with one operational alert: **at least three bad API outcomes within
15 minutes**, where bad means `provider_error`, `timeout`, `configuration_error`,
`internal_error` or `rate_limited`. This minimum count avoids alerting on one
isolated failure. Exclude invalid requests and browser reports. Start with a
one-hour repeat interval and tune the count/window to actual traffic.

In **Alerts → Monitors**, check whether this account exposes Workers Logs. Create
a threshold monitor using the above Worker/event/outcome filters and `COUNT`,
with threshold `> 2`, a 15-minute evaluation window and a dataset-supported
execution interval no longer than that window. Choose an authorized email or
webhook destination. Preview against known test events, then verify delivery and
recovery. [Cloudflare's application-event example](https://developers.cloudflare.com/workers/observability/logs/workers-logs/#alert-on-warning-queries-with-monitors)
and [Monitors reference](https://developers.cloudflare.com/notifications/monitors/)
describe dataset availability, supported intervals and destinations.

A saved Query Builder view is not an alert. If Workers Logs is unavailable to
Monitors in this account, record the limitation and leave the alert portion of
#55 open until a supported monitored data source or scheduled evaluator is
configured and verified. Do not claim a default Worker exception notification
covers handled provider HTTP errors.

When notified, open API failures and throttling for the alert window. Check
provider/model and outcome, then distinguish provider throttling, our inference
limiter, missing credentials and timeouts. Check provider status/quota or Worker
configuration as appropriate, without copying secrets into logs. Confirm the
error count returns below the threshold and the monitor recovers.

## Sampling, retention and rollout

`wrangler.toml` enables stored Workers Logs with sampling `1` (all invocations)
and disables automatic invocation logs, leaving structured application events.
Query strings are redacted from Cloudflare platform telemetry.
Cloudflare still supplies platform metadata such as deployment/request identifiers;
this is distinct from application fields. Do not add request bodies to logs.
Cloudflare currently documents a maximum seven-day retention period; verify the
actual account settings and usage limits at deployment. No external log export or
longer-lived store is introduced. See [Workers Logs](https://developers.cloudflare.com/workers/observability/logs/workers-logs/).

Deploy the Worker before publishing the browser update when possible. The
capability check also protects either release order. If rolling back the Worker,
reload the guidance page to clear its cached capability result. Set
`operational_telemetry_enabled: false` and rebuild the site to stop browser
reports; Worker API events remain independent of that switch.

## Verification and completion checklist

Offline checks require no provider calls or production changes:

```bash
node --test tests/*.test.mjs
npx wrangler@4 deploy --dry-run --outdir /tmp/hanumanji-worker-check
bundle exec jekyll build
git diff --check
```

Tests mock upstream responses and exercise chat/embedding success, malformed
responses, provider errors, timeouts, provider/Worker throttling, invalid telemetry,
independent quotas, index failures, semantic/keyword retrieval, capability checks
and reporting failure isolation. They do not establish production delivery.
For local browser reporting, follow the [local chat setup](chat-provider-switching.md#local-dev-server)
and explicitly enable `operational_telemetry_enabled` in a temporary local config.
Use mocked provider responses for deliberate failure tests; never publish a test
switch or intentionally throttle production users.

Before closing #55, fill in this deployment record:

- [ ] Deployed Worker version/date and browser deployment verified.
- [ ] Sampling, actual account retention and usage limits recorded.
- [ ] API and browser events visible; representative log inspected for excluded fields.
- [ ] Saved-view URLs for API volume, latency, failures, throttling, index and retrieval health recorded.
- [ ] Success, provider failure, timeout, provider throttling, Worker throttling, index failure and keyword fallback verified in a controlled deployed environment.
- [ ] Alert monitor URL, threshold/window, repeat interval and authorized destination recorded.
- [ ] Alert delivery and recovery verified; response steps checked.

## Account setup record — 2026-12-24

The supplied observability token was verified as active, with access to saved
queries and notification configuration. Credentials and the alert email remain
in the ignored local environment file; neither is recorded here.

Six production-scoped views now exist. Open **Observability → Queries** in the
Hanumanji.ai Cloudflare account and select their names:

| Saved query | ID |
| --- | --- |
| Hanumanji — API volume | `a1d9o7bjh6phigpi4dqmgq9z` |
| Hanumanji — API latency | `wjmn1lzd058yx3oay3ehm60g` |
| Hanumanji — API outcomes | `c4p31zuhr6jqftmq015yvb1g` |
| Hanumanji — Throttling | `ol0e2u8pq5hf4cf9ayl4kek9` |
| Hanumanji — Index health | `89lgn6ex03x1l7oxzl630ru2` |
| Hanumanji — Retrieval health | `ck9sf6dch9f3hklxv0ohhmph` |

All filter to `$metadata.service = hanumanji-api` and `schema_version = 1`.
API outcomes includes successes and failures for consistent denominators. These
views can remain empty until the production Worker and browser are updated.

Definitions were run successfully against stored events from an isolated PR82
Worker with no provider credentials or production bindings. Browser-originated
index and keyword-fallback reports and API invalid/configuration errors reached
Workers Logs; the synthetic question was absent from stored records. Latency
query syntax was validated, but no successful live-provider latency was measured.
Effective staging settings confirmed sampling `1`, persistence enabled and
automatic invocation logs disabled. The temporary test Worker is removed after
validation. This does not establish production deployment or alert delivery.

The account exposes `logs.workersLogs` through SQL introspection. The following
monitor query was validated against the staging service (one expected
configuration failure), then scoped below to production. Direct comparisons are
intentional: this account rejected `IN` applied to a JSON attribute.

```sql
SELECT COUNT(*) AS value
FROM logs.workersLogs
WHERE accountTag = 'af86ad0762a15106eea3a63829d709eb'
  AND scriptName = 'hanumanji-api'
  AND timestamp >= NOW() - INTERVAL '15' MINUTE
  AND attributes['schema_version'] = 1
  AND attributes['source'] = 'worker'
  AND attributes['event'] = 'api_request'
  AND (attributes['outcome'] = 'provider_error'
    OR attributes['outcome'] = 'timeout'
    OR attributes['outcome'] = 'configuration_error'
    OR attributes['outcome'] = 'internal_error'
    OR attributes['outcome'] = 'rate_limited')
```

Create **Hanumanji API failures** under **Alerts → Monitors**, using this SQL in
Manual time-range mode, threshold `> 2`, a 15-minute window and a one-hour repeat
interval. Select a supported execution interval no longer than 15 minutes and
the authorized destination from the local configuration. Preview, verify an alert
and recovery, and record its URL. The public API/CLI catalog inspected during
setup exposed notification policies but no monitor-creation operation; creating
a notification subscription alone would not configure the threshold evaluator.
No monitor or test notification has been created or sent yet.

Production deployment, live view population, actual account retention/limits,
monitor creation and verified alert delivery/recovery remain open under #55.
Reranking instrumentation remains conditional on adding that feature under #49.
