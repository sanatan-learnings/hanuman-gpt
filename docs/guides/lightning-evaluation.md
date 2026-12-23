# Evaluate Lightning against Ultra

Nemotron 3.5 Lightning is the configured chat default under #50, following the initial comparison and local browser testing in English and Hindi. Ultra remains selectable as an alternative. OpenAI embeddings and source indexes are unchanged.

## Model configuration

Select **NVIDIA API Catalog → Nemotron 3.5 Lightning** in Config. Its registered ID is `nvidia/nemotron-3.5-lightning-30b-a3b`. It uses the same public NVIDIA key as Ultra, a 2,048-token limit, temperature 1, top-p 0.95, thinking disabled and explicit non-streaming responses. Worker-owned settings cannot be overridden by the browser.

The [public API reference](https://build.nvidia.com/nvidia/nemotron-3.5-lightning-30b-a3b/apireference) documents request fields. The [model card](https://build.nvidia.com/nvidia/nemotron-3.5-lightning-30b-a3b/modelcard) does not list Hindi among supported languages. Hindi/Hinglish quality must be evaluated rather than inferred from English performance.

## Repeatable local comparison

Use Node 22+ and a local `.dev.vars` containing the public `NVIDIA_API_KEY`:

```bash
node --env-file=.dev.vars scripts/evaluate-chat-models.mjs \
  --output /private/tmp/hanuman-chat-evaluation.jsonl
```

This opt-in command sends **18 API requests, consuming applicable quota**, if all initial answers succeed: six cases and three follow-ups for each of Ultra and Lightning. It runs sequentially with a 45-second request timeout and alternates model order. It never runs in CI. Automated tests mock all upstream calls.

Both models receive the same fixed passage fixtures and the exact `buildSystemPrompt` used by the app. No embedding calls, index regeneration or retrieval changes occur. Follow-ups include the actual previous answer. This isolates generation quality; it is a small exploratory evaluation, not a representative retrieval benchmark.

The output file is created with owner-only permissions and must not already exist. It records answers, HTTP failures, latency and provider token usage. Raw upstream errors and keys are not recorded. Cost stays `null` until calculated using actual applicable account rates; token counts alone are not dollar-cost evidence. Keep reports outside the repository unless explicitly reviewed for publication.

## Review and promotion

Review each answer and record a verdict with rationale for:

- English/Hindi/Hinglish fluency and requested script.
- Correct use of the supplied passages and references; no invented events, dates or guarantees.
- Respectful devotional tone, practical relevance and honest uncertainty.
- Follow-up continuity, usable final text and absence of reasoning leakage/truncation.

Compare errors, latency distributions and token usage; do not claim a speed or cost advantage from model size alone. Extend the fixture set with representative real retrieval results when reviewing future default changes. Test the browser in both interfaces and confirm saved model selections, citations and manual recovery.

`_data/chat.yml` and the NVIDIA provider's `default_model` both select Lightning; Ultra remains in `models`. After merge, deploy the Worker before the site, then verify fresh-browser defaults, production follow-ups and manual recovery. Existing valid saved model selections remain respected. Revert both default settings to Ultra if rollback is needed. A successful HTTP request or a Devanagari character check is not a quality pass.

PR #51 is already merged. Source grounding improvements continue in #53; the initial comparison findings remain in [the results report](lightning-initial-results.md).
