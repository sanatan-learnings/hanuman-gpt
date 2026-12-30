# Embedding providers, models and indexes

Model choices, deferred providers and promotion status are maintained in
[model decisions](../reference/model-decisions.md). The settings below describe
the runtime configuration, not a separate selection decision.

Config has separate **Embeddings provider** and **Embeddings model** selectors, matching the chat selectors. Each model is bound to a registered index. Guidance loads the selected model’s English or Hindi index when you send a question and reuses it for follow-ups in that language until you leave the page. Chat selection and conversation history are preserved.

## Configuration

`_data/embeddings.yml` selects the site default:

```yaml
active_provider: openai
active_model: text-embedding-3-small
```

`_data/embedding-providers.json` defines provider names, endpoints, Worker request types, credential names and model profiles. Each profile specifies dimensions, query options and an index ID. The browser and Worker share the registry and `assets/js/embedding-protocol.mjs` for model resolution, request adapters and response validation. Credentials remain in Worker secrets (or existing user-provided key mode), never in this registry.

`_data/embedding-indexes.json` maps each index ID to its provider, model, dimensions and manifest path. A model without a matching index cannot be selected. The current choices remain:

| Provider | Model | Dimensions | Selection |
|---|---|---:|---|
| OpenAI | `text-embedding-3-small` | 1,536 | Default |
| Amazon Bedrock | `cohere.embed-multilingual-v3` | 1,024 | Unavailable — validation pending |
| Hugging Face | `sentence-transformers/paraphrase-multilingual-mpnet-base-v2` | 768 | Available |

The existing Hugging Face files contained 768-value vectors but incorrectly labelled them as 384 dimensions. Their dimension metadata and manifest checksums have been corrected; vectors are unchanged.

Jekyll builds separate English and Hindi manifests and collection files from the checked-in bilingual indexes. The generation and evaluation tools still use the bilingual files.

## Provider availability

Bedrock remains visible as a disabled, greyed-out option until its published-page
coverage and live retrieval checks under #41 are complete, as recorded in the
decision record. Its selection
readiness is configured in `embedding-providers.json`:

```json
"availability": {
  "selectable": false,
  "label": {
    "en": "Unavailable — validation pending",
    "hi": "अनुपलब्ध — जाँच बाकी है"
  },
  "reason": {
    "en": "Search coverage and retrieval checks are not yet complete.",
    "hi": "खोज की सामग्री और खोज परिणामों की जाँच अभी पूरी नहीं हुई है।"
  }
}
```

Providers without `availability.selectable: false` remain selectable. The native
option is disabled in the rendered page and in the client-generated options.
Its localized unavailable label communicates the state without relying only on
color or hover. No permanent explanation is shown below the selector.

A saved disabled selection recovers to the configured enabled default, currently
OpenAI. The page shows a persistent English/Hindi recovery notice above the
collapsed Config panel and updates the saved provider when storage permits.
Other providers' remembered models and chat preferences are preserved. An
explicit enabled-provider selection dismisses the old recovery notice. Apply,
index-loading and query paths also reject a disabled provider before fetching.

Bedrock's registration, existing index, Worker adapter and backend tests remain
available for validation. No Worker deployment, index regeneration, credential
change or default-provider change is part of this UI readiness change. Adding
credentials does not enable the option. Change the flag deliberately only after
complete English/Hindi coverage, a working live query path and reviewed retrieval
results are verified under #41.

## Adding a model

1. Generate document vectors with the exact model, dimensions and document/passage settings required by that model. Put a new model's files in a distinct directory; preserve the previous index for rollback.
2. Register its manifest in `embedding-indexes.json`, including the matching provider, model and dimensions.
3. Add the model profile to its provider's `models`, pointing to that index. Set its query options to the corresponding retrieval/query mode. A new API format also requires an adapter in `embedding-protocol.mjs`; Bedrock uses the existing signed Worker adapter.
4. Configure the provider credentials in the Worker, deploy the Worker first, then publish the site. Legacy request types and response shapes remain supported, but unregistered model IDs are rejected. The registry now owns the Bedrock model selection; `BEDROCK_EMBEDDING_MODEL` no longer overrides it.
5. Check retrieval in English, Hindi and Hinglish before changing the default. #48 owns adding/evaluating public NVIDIA Nemotron embeddings; #41 owns collection coverage parity. This change adds the configuration foundation.

The loader checks metadata for the manifest, every manifest entry and every collection file, and checks each stored vector's dimensions. Query response dimensions are checked before retrieval. Old vectors are cleared while a new index loads, and switching is blocked during loading or an answer. Invalid indexes fail visibly rather than mixing vectors from different models.

Existing `hc_embeddings_provider_override` preferences are preserved. Model choices use `hc_embeddings_model_overrides`, remembered per provider. Removed models or malformed preferences recover to a valid configured selection. Clear both keys to return to site defaults.

## Generate existing indexes

Use the repository virtual environment:

```bash
source venv/bin/activate
verse-embeddings --multi-collection \
  --provider openai \
  --collections-file _data/collections.yml \
  --output-dir data/embeddings/providers/openai/collections

verse-embeddings --multi-collection \
  --provider bedrock-cohere \
  --collections-file _data/collections.yml \
  --output-dir data/embeddings/providers/bedrock-cohere-embed-multilingual-v3/collections

verse-embeddings --multi-collection \
  --provider huggingface \
  --model sentence-transformers/paraphrase-multilingual-mpnet-base-v2 \
  --collections-file _data/collections.yml \
  --output-dir data/embeddings/providers/huggingface-paraphrase-multilingual-mpnet-base-v2/collections
```

Bedrock generation uses your configured AWS credentials and region. After any generation, verify manifest coverage, dimensions and model metadata before publishing. The runtime's model/index registry does not configure the generation SDK.

For the short invocations in Hanuman Ashtottara Shatanamavali, prepend the
localized collection heading, a newline, the original Sanskrit invocation and
a blank line to the SDK's `build_document(verse, lang)` output. Use
`Hanuman Ashtottara Shatanamavali (108 Names of Hanuman)` for English and
`हनुमान अष्टोत्तरशतनामावली (हनुमान जी के १०८ नाम)` for Hindi. Both enabled
providers use this input.

## Local verification and rollout

Run `node --test tests/*.test.mjs` (Node 22+) and serve Jekyll using the [local Worker instructions](chat-provider-switching.md). In `/guidance/?lang=en`, verify the separate selectors, matching index loading, saved choices and Hindi interface. One available model currently appears under each provider; the selector supports additional registered models.

Worker secrets remain `OPENAI_API_KEY`, `HF_TOKEN` and AWS credentials (`AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, optional `AWS_SESSION_TOKEN`, plus `AWS_REGION`). A missing secret does not borrow another provider's key. Bedrock requires the Worker and fails if query embeddings are unavailable; OpenAI and Hugging Face retain their existing keyword fallback when live query embedding requests fail.

For rollback, restore the previous `active_provider` and `active_model` and republish the site; retain its Worker adapter and matching index. Browser overrides take precedence, so test defaults in a fresh browser profile. No vectors were regenerated for this separation, and the OpenAI default is unchanged.

## Published-page coverage checks

The current content PR updates OpenAI and Hugging Face to cover all published
verse pages in all five enabled collections. Bedrock is explicitly deferred
under #41. Run the offline audit after any verse/index update:

```bash
./venv/bin/python scripts/check-embedding-coverage.py
# Check the deferred provider explicitly to see its remaining gaps:
./venv/bin/python scripts/check-embedding-coverage.py --provider bedrock-cohere
```

The audit checks both language URL sets against actual published frontmatter,
not README counts, and rejects missing collections, duplicates, stale URLs,
wrong model metadata, counts and checksum mismatches. CI runs it through the
Python regression suite. [Generation evidence and retrieval limits](../evidence/embedding-coverage.md)
are recorded separately: complete coverage does not establish retrieval parity.
OpenAI remains the default.
