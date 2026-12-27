# Operational observability verification

Issue [#55](https://github.com/sanatan-learnings/hanuman-gpt/issues/55) is supported
by production checks on 2026-12-25 UTC and controlled deployed checks on 2026-12-26
UTC. The [runbook](../../guides/observability.md) explains access, event fields,
queries and response steps. [verification.json](verification.json) contains the
sanitized results. Credentials, recipient addresses and full email bodies are
excluded.

## Completion record

- [x] Chat and query-embedding counts, provider/model, latency, outcome, timeouts
  and rate-limit source are instrumented and verified. Reranking remains
  conditional on implementing #49.
- [x] Browser index-load and retrieval/fallback reports are instrumented, validated
  by the Worker and visible in stored logs.
- [x] Six authenticated Cloudflare views cover volume, p50/p95 latency, outcomes,
  throttling, index health and retrieval health. The runbook documents consistent
  denominators for error/fallback rates. The enabled failure monitor dispatched
  an automatic notification with the configured threshold.
- [x] Structured application events omit content and credentials. Privacy
  sentinels were absent from deployed test logs; sampling, retention and ingestion
  limits are recorded below.
- [x] Success, failure, timeout, both throttling sources and browser report
  scenarios were checked. The runbook documents inspection and response steps.

These results complete the operational verification for #55. They do not measure
retrieval relevance or answer quality.

## Production deployment

| Item | Verified value |
| --- | --- |
| Worker | `hanumanji-api` |
| Worker version | `3705d0db-32b1-4f15-ac56-7c6670ae8952` |
| Source commit | `db45ceca3345e0674195f664266b57cb1ae79617` |
| Production check | 2026-12-25 08:13 UTC |
| Stored logs | Enabled; persistence enabled; sampling `1` |
| Automatic invocation logs | Disabled |
| Query-string redaction | Enabled |
| Browser reporting | Enabled on live guidance; capability check, index-load and retrieval reports reached the Worker |

Production chat through NVIDIA and query embeddings through OpenAI returned HTTP
200. Stored API-volume results identified their registered provider/model; index
and retrieval views each contained the browser report. This is a deployment
smoke check, not an endorsement of either model's response quality. Existing
provider secrets and production bindings were preserved.

## Account retention and usage

The account usage-limit API reported `plan: free`, `status: normal`, effective
`sample_rate: 1` and a limit of **500,000,000 bytes per day** during verification.
No limit reset was pending (`resets_at: null`). This is a snapshot, not a guarantee
that future traffic will stay within the allowance.

Cloudflare documents **seven-day retention** for the Free plan and stops new
ingestion at its daily cap until 00:00 UTC. This retention value comes from the
[plan documentation](https://developers.cloudflare.com/observability/pricing/),
not from waiting seven days for an expiry test. No external export or retention
override was introduced. The usage-limit endpoint does not expose a retention
setting. See the runbook for checking account usage and plan changes.

## Controlled deployed scenarios

A temporary wrapper imported the repository's unmodified Worker entry point at
commit `78c3f27`. Its upstream `fetch` returned mock responses or waited for the
real timeout controller to abort. The wrapper used fake credentials and no
production bindings. It was invoked sequentially; the Worker's own handler and
telemetry validator produced the stored events. No live model calls, production
rate-limit tests or production configuration changes were needed.

| Scenario | HTTP result | Stored event |
| --- | --- | --- |
| Chat success | 200 | `api_request`, `chat`, `success` |
| Embedding success | 200 | `api_request`, `query_embedding`, `success` |
| Chat / embedding upstream 503 | 502 each | `provider_error` for each operation |
| Chat / embedding timeout | 504 each | `timeout` for each operation |
| Chat / embedding upstream 429 | 429 each | `rate_limited`, `rate_limit_source: provider` |
| Worker inference limit | Ten 200 responses, then 429 | `rate_limited`, `rate_limit_source: worker`; unresolved operation/provider/model remain `unknown` |
| Index-load failure report | 204 | `source: browser`, `index_load`, `failure` |
| Keyword-fallback report | 204 | `source: browser`, `retrieval`, `success`, `method: keyword`, `reason: query_embedding_failed` |

Eleven scenarios produced **21 stored application events**, checked at
2026-12-26 07:58:30 UTC. Input, answer, fake credential and raw timeout-exception
sentinels were absent. The temporary Worker
`hanumanji-scenarios-verify-20261226` was deleted after verification.

Browser failure/fallback cases above validate accepted reports and stored fields;
they do not represent a real visitor's failed index download. Offline browser
instrumentation tests cover reporting isolation and pipeline behaviour. A
successful retrieval report describes execution, not semantic relevance.

## Automatic alert and window expiry

A separate temporary monitor copied the production SQL, threshold, one-minute
execution/averaging settings, hourly repeat and configured email destination.
**Only the Worker name in the SQL changed** to
`hanumanji-log-match-verify-20261225`. Controlled `provider_error` JSON events
were emitted into that Worker's stored logs. There was no constant added to the
SQL and no manual notification-test call for this monitor.

| Check | Result (2026-12-26 UTC) |
| --- | --- |
| Monitor created | 07:45:46 |
| Success exclusion | Four success events confirmed stored; zero matched the failure query |
| Automatic condition recorded | 07:48:47.821379563; result **16 >= 3** |
| Notification dispatched | 07:52:05.199015 |
| Failure emission stopped | After notification was observed at 07:52:34 |
| Query window cleared | Count **0** at 07:53:50 |
| Cleanup | Temporary Worker and monitor deleted; production settings matched their pre-test fingerprint |

Cloudflare notification history verifies automatic dispatch. The operator had
separately confirmed receipt of a manual test email. The event-driven automatic
email's inbox receipt and a recovery email were not separately confirmed. The
zero count establishes that events expired from the query window; no recovery
notification or internal monitor-state transition is inferred from that alone.

The approximately six-minute creation-to-dispatch delay explains why a short
smoke check can miss a notification. It is an observation, not a service-level
guarantee. Earlier two-minute/zero-count probes were inconclusive and are not used
as the acceptance evidence.

## Local validation

The focused instrumentation command passed **10 tests**:

```bash
node --test tests/operational-worker.test.mjs tests/operational-client.test.mjs
```

The broader Node suite was also attempted in this sparse checkout: 56 passed and
three failed because checked-in embedding files under `data/embeddings/` were
excluded. It is not reported as a full-suite pass. No application code changes
are included in this documentation PR.
