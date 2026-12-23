# Evaluate Nemotron embeddings

## Current status

Work for #48 is based on merged PR #54. OpenAI remains the embedding default, and Lightning remains the chat default. The NVIDIA embedding candidate has `enabled: false` in `_data/embedding-providers.json`, so it is hidden in Config and rejected by the Worker until its index is generated and reviewed.

On December 23, 2026, public API smoke tests returned HTTP 400 with `DEGRADED function cannot be invoked`. A full generation attempt also stopped on its first request. No NVIDIA index or retrieval results have been produced, and no replacement/default decision has been made.

## Model and retrieval settings

The [public API reference](https://build.nvidia.com/nvidia/nemotron-3_5-embed-1b/apireference) documents `nvidia/nemotron-3.5-embed-1b` at `https://integrate.api.nvidia.com/v1/embeddings`. This candidate uses 2,048 dimensions, float encoding and `truncate: NONE` to reject rather than silently truncate long inputs. Documents use `input_type: passage`; searches use `input_type: query`. Both settings are recorded in each generated collection and checked before loading it.

The [model card](https://build.nvidia.com/nvidia/nemotron-3_5-embed-1b/modelcard) includes Hindi and Hinglish among its text evaluation languages. Application retrieval quality still requires comparison on this corpus.

NVIDIA uses the public `NVIDIA_API_KEY` through the Worker. It cannot use the direct browser OpenAI key. The Worker owns query options and ignores client-supplied modes, dimensions and endpoints.

## Generate a matching index

Use Node 22+ and the existing ignored `.dev.vars` with `NVIDIA_API_KEY`:

```bash
node --env-file=.dev.vars scripts/generate-nvidia-embeddings.mjs
```

This makes live provider requests and consumes applicable quota. It reads the checked-in OpenAI corpus, verifies coverage against enabled collections and generates matching NVIDIA document vectors. Current coverage is five collections, 189 English and 189 Hindi passages, including Hanuman Bahuk. It preserves the passage metadata and URLs. It does not regenerate translations or change the source content.

The output is a separate versioned directory:

```text
data/embeddings/providers/nvidia-nemotron-3.5-embed-1b-v1/collections/
```

The generator sends batches of at most 16 passages and caches completed vectors in the system temporary directory. Rerunning resumes matching cached passages. Cache keys include rendered passage text, model, dimensions and passage options. Use `--cache-dir PATH`, `--batch-size N` or `--output-dir PATH` when needed. Keep the same cache directory for resumption; do not reuse it across a provider model revision without reviewing the cached results.

It publishes a manifest only after all collections complete and refuses to overwrite an existing manifest. For a later generation, use a new output directory and update the registered index path as part of the reviewed change. Real vectors must be generated; mock vectors used in automated tests are confined to temporary fixtures.

## Compare retrieval

After generation, add `OPENAI_API_KEY` to `.dev.vars` for baseline query embeddings and run:

```bash
node --env-file=.dev.vars scripts/evaluate-embedding-models.mjs \
  --output /private/tmp/hanuman-embedding-comparison.jsonl
```

The output path must not exist. The file is created with owner-only permissions. The fixed public fixture set has 21 questions (seven intents in English, Hindi and Hinglish), covering all five collections; a complete run sends 42 query requests across both models. API calls never run in CI. An existing alternative manifest can be selected with `--nvidia-index PATH`.

The runner rejects unequal collection/passage coverage, stale passage content and mismatched dimensions/settings before issuing queries. It records ranked source URLs, Hit@3, reciprocal rank within the top ten, query latency and provider token usage. Dollar cost remains unknown until calculated using applicable account rates. It does not call a chat model, so generation is excluded from this comparison.

Review individual rankings as well as aggregate results and split findings by language. This is a small curated retrieval check with incomplete relevance judgments, not a general benchmark. NVIDIA vectors use title, collection name, original text, transliteration and literal translation from existing index records. Historical OpenAI vectors are reused; their original rendering recipe is not established here. Equal rows and coverage therefore do not establish identical historical embedding inputs. A controlled pure-model comparison would need both document indexes regenerated from the same rendering recipe. Existing generated-text quality problems remain #25's responsibility.

## Enablement and rollback

1. Generate the complete NVIDIA index and compare retrieval, latency, failures and applicable cost against OpenAI. Record actual results; successful transport alone is insufficient.
2. Change the NVIDIA registry entry to `enabled: true` only with the matching index included. Verify the selector, index loading and English/Hindi follow-ups locally.
3. Deploy the merged Worker before publishing a site that exposes the provider. Keep both model/index choices available.
4. If results justify switching the site default, update both fields in `_data/embeddings.yml` to `nvidia-api` and `nvidia/nemotron-3.5-embed-1b`. That switch has not been made.
5. Roll back by selecting OpenAI with `text-embedding-3-small` and its preserved index. Never query one provider's vectors using another provider's model. Saved browser preferences take precedence over site defaults.

Collection parity with the older Cohere and Hugging Face indexes remains in #41; it does not block a comparison between equally covered OpenAI and NVIDIA indexes.
