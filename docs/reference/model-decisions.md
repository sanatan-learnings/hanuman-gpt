# Model decisions

Last reviewed: 2026-12-23.

Model choices apply to a specific workflow. A successful chatbot deployment does
not establish accuracy for translating Awadhi or generating verse explanations.
A model selected for reviewed content generation is not automatically a chat
model or a replacement for query embeddings.

## Current choices

| Workflow | Model | Decision and limits |
| --- | --- | --- |
| Ask Hanuman chatbot default | NVIDIA API Catalog: `nvidia/nemotron-3.5-lightning-30b-a3b` | Configured default after owner browser testing and PR #52. Known Hindi/Hinglish and grounding weaknesses remain; this is not a general quality pass. |
| Chat alternative | NVIDIA API Catalog: `nvidia/nemotron-3-ultra-550b-a55b` | Selectable alternative. Its grounding also needs improvement; it is not an automatic fallback. |
| Chat manual recovery | OpenAI: `gpt-5.4-mini` | Selectable recovery option and the model used by direct browser-key mode. No automatic cross-provider fallback. |
| Reviewed Sundar Kaand text generation | OpenAI: `gpt-6.2-sol` | Recommended for a further reviewed batch among tested profiles. Ten reviewed entries were published through PR #61. Not approved for unattended generation of all 598 entries and not registered as a site chat model. |
| Default query and passage embeddings | OpenAI: `text-embedding-3-small` | Remains the configured embedding model. Changing the chat model does not change embeddings or indexes. |

Runtime defaults live in [`_data/chat.yml`](../../_data/chat.yml) and
[`_data/embeddings.yml`](../../_data/embeddings.yml). Chat API profiles live in
[`_data/chat-providers.json`](../../_data/chat-providers.json); embedding models
and matching indexes live in
[`_data/embedding-providers.json`](../../_data/embedding-providers.json) and
[`_data/embedding-indexes.json`](../../_data/embedding-indexes.json).
These files determine actual behavior; this document records the decisions and
their limits. Valid saved browser preferences can override site defaults.

## Models not selected for Sundar Kaand text generation

These findings concern offline verse enrichment, not a separate decision to
remove a model from the chatbot.

| Tested model | Decision |
| --- | --- |
| `nvidia/nemotron-3.5-lightning-30b-a3b` | Rejected draft: substantive Awadhi meaning, chronology and source-word errors. Retaining it as the chat default does not reverse this finding. |
| `nvidia/nemotron-3.5-super-vl-120b-a12b` | Initially promising on one passage, then not selected after seven of nine additional entries had substantive meaning or narrative errors. Do not treat the earlier provisional preference as the final decision. |
| `qwen/qwen4-35b-a3b` | Rejected for the pilot following language, grounding and transliteration problems. |

Other catalog candidates, including GLM, were proposals for testing, not approved
replacements. Do not resume generation with a rejected profile without the
explicit reevaluation called for in the detailed decision record.

## Open work and provider boundaries

- [#53](https://github.com/sanatan-learnings/hanuman-gpt/issues/53) owns chatbot
  grounding, source identity and citation quality across the configured chat models.
- [#48](https://github.com/sanatan-learnings/hanuman-gpt/issues/48) owns Nemotron
  embeddings evaluation. It has not replaced the OpenAI default. Draft
  [#58](https://github.com/sanatan-learnings/hanuman-gpt/pull/58) must not merge
  while the reported provider error remains unresolved.
- [#41](https://github.com/sanatan-learnings/hanuman-gpt/issues/41) owns retrieval
  coverage and validation across embedding providers. Complete OpenAI/Hugging
  Face coverage does not establish equal retrieval quality; Bedrock remains
  unavailable in the UI pending validation.
- Public NVIDIA runtime calls use **build.nvidia.com / NVIDIA API Catalog** and
  `NVIDIA_API_KEY`. Internal Inference Hub is not an approved production backend
  for this project. Its credentials are not interchangeable with public keys.

## Evidence and operating instructions

- [Chat configuration and recovery](../guides/chat-provider-switching.md).
- [Initial Lightning/Ultra chat results](../guides/lightning-initial-results.md):
  observed language and grounding problems, and the later owner default selection.
- [PR #52](https://github.com/sanatan-learnings/hanuman-gpt/pull/52): chat default
  change and recorded production rollout checks.
- [Sundar Kaand model evaluation](../guides/sundar-kaand-model-evaluation.md):
  workflow-specific rejection decisions, preserved outputs and GPT-6.2 Sol recommendation.
- [Reviewed content workflow](../guides/sundar-kaand-text-generation.md) and
  [PR #61](https://github.com/sanatan-learnings/hanuman-gpt/pull/61): published
  reviewed batch and limitations. Verify supported SDK request settings before
  further generation; the evaluation used an isolated Responses adapter.
- [Embedding configuration](../guides/embedding-provider-switching.md).

When changing a model, update its configuration, this summary and the relevant
evaluation record together. Record the workflow, exact model ID, request profile,
evidence, known failures and rollout status. Keep functional/API checks separate
from semantic quality review; do not transfer a model approval between workflows.
