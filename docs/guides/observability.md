# Viewing operational metrics

## Open Cloudflare

1. Open [Workers & Pages](https://dash.cloudflare.com/?to=/:account/workers-and-pages) and select the account that owns Hanumanji.ai.
2. Select **hanumanji-api** → **Observability** → **Overview** to use Query Builder.
3. Choose a time range, add filters and grouping, and run the query. Results include charts and a summary table.

You can also open [Cloudflare Observability](https://dash.cloudflare.com/?to=/:account/workers-and-pages/observability) directly after signing in.
These links require account access; they do not expose operational data publicly.

## Provider and model breakdown (planned under #55)

Cloudflare does not identify our AI providers or models automatically. The Worker
must emit structured completion events with fields such as `event`, `operation`,
`provider`, `model`, `duration_ms` and `outcome`.

After [#55](https://github.com/sanatan-learnings/hanuman-gpt/issues/55) adds those events and enables stored logs, create these queries using the emitted fields available in Query Builder:

| View | Filter | Group by | Visualizations |
| --- | --- | --- | --- |
| Provider/model performance | Completion events; operation = chat or embedding | Provider, model | Count, median and p95 of `duration_ms` |
| Provider failures | Completion events; failure outcome | Provider, model, error category | Count |
| Browser retrieval health | Index-load or retrieval-fallback events | Event, embedding provider/model | Count |

Save the queries with descriptive names. Cloudflare gives saved queries a
shareable URL for other authorized account members; add those URLs here once
the queries exist. The Worker cannot directly observe browser index-load
failures or keyword fallback, so those views also need browser instrumentation.

**Current status:** The repository logs chat provider/model as text, but does not
yet emit the proposed structured completion or browser events. The queries above
are setup instructions, not existing dashboards. The checked-in Worker config
does not explicitly enable stored observability logs; verify account settings
and deploy the required configuration as part of #55. Record the deployed
sampling and retention settings here when configured.

Only operational fields belong in these events: exclude questions, answers,
retrieved text, credentials and persistent visitor identifiers. Request success
measures availability, not answer quality.

## Cloudflare reference

- [Workers Logs](https://developers.cloudflare.com/workers/observability/logs/workers-logs/): enabling stored logs and emitting structured fields.
- [Query Builder](https://developers.cloudflare.com/workers/observability/query-builder/): grouping, percentile charts and saved-query links.
