# Model decisions

Reviewed: 2026-12-29. This is the single record for model choices and status changes.
Decisions are workflow-specific; procedures and detailed results belong in linked guides.

## Current choices

| Workflow | Model | Decision |
| --- | --- | --- |
| Chat default and direct-key mode | OpenAI `gpt-5.4-mini` | Owner-selected in PR #92 after the English/Hindi pilot; effective after publication. |
| Experimental chat | NVIDIA `nvidia/nemotron-3.5-lightning-30b-a3b` | Replaced as default after unsupported claims and a Hindi JSON failure. |
| Chat alternative | NVIDIA `nvidia/nemotron-3-ultra-550b-a55b` | Selectable, but availability-blocked; no latest quality comparison. |
| Reviewed verse text | OpenAI `gpt-6.2-sol` | Used for Sundar Kaand, Stuti, Kavacham and Pancharatnam; retained for 21 reviewed Panchmukhi Kavacham verses under #108. Review remains required; no unattended bulk approval. |
| Default embeddings | OpenAI `text-embedding-3-small` | Retain the matching model/index. |
| Alternative embeddings | Hugging Face `sentence-transformers/paraphrase-multilingual-mpnet-base-v2` | Selectable; coverage does not establish retrieval parity. |
| Deferred embeddings | Bedrock `cohere.embed-multilingual-v3` | Disabled pending coverage and live retrieval validation under #41. |
| Guidance reranking | Selected chat model | PR #92 reuses its profile; no dedicated reranker selected. |

The [OpenAI pilot](../evidence/guidance-grounding.md#reader-focused-guidance-pilot-december-26)
was closer to the intended guidance style, not a comprehensive quality pass.
The [#53 quality pilot](../evidence/guidance-grounding.md#answer-quality-checklist-53)
retains the configured default after targeted prompt and length fixes; limited
assistant review is not comprehensive validation. Lightning and Ultra were not
retested. Valid saved browser preferences override the site default.

**Ultra, 2026-12-26:** listed by the API, but inference returned 404 and the signed-in
playground reported high-demand unavailability. This is an availability blocker,
not a quality failure. [Summary](../evidence/guidance-grounding.md#ultra-availability).

Public chat uses public OpenAI/NVIDIA accounts; internal Inference Hub is excluded.
No automatic cross-provider fallback. Changing chat models does not change embeddings.

## Other evaluations

| Sundar Kaand enrichment candidate | Decision |
| --- | --- |
| Lightning | Rejected for meaning, chronology and source-word errors. |
| `nvidia/nemotron-3.5-super-vl-120b-a12b` | Not selected: substantive errors in seven of nine additional entries superseded the initial preference. |
| `qwen/qwen4-35b-a3b` | Rejected for language, grounding and transliteration errors. |
| Ultra | Excluded from offline enrichment under the owner’s cost preference. |

The `google/gemma-3-12b-it` / `z-ai/glm-5.3-flash` comparison remains untested.
`nvidia/nemotron-3.5-embed-1b` (#48) and `nvidia/nemotron-3.5-rerank-1b` (#49)
remain evaluation proposals. None is approved as a replacement. Reusing a rejected
profile requires an explicit reevaluation decision here.

## Configuration and evidence

**Sundar Kaand continuation, 2026-12-30:** retain `gpt-6.2-sol` with the existing
Responses profile and SDK 0.103.0 prompt/parser for ten reviewed entries; retain
both enabled matching embedding models. No media model selected. See the
[batch evidence](../evidence/sundar-kaand-next-batch.md).

**Hanuman–Bhima background source, 2026-12-29 (#19):** retain
`text-embedding-3-small` and the registered multilingual MPNet model for nine
episode summaries, available to live Guidance in their matching embedding spaces.
MPNet vectors use the cached revision `4328cf26390c98c5e3c738b4460a05b95f4911f5`.
Summaries and four
Chalisa connections were drafted and reviewed in-session; no external text model
was called. Bypass the legacy SDK commands' hardcoded GPT-4o/GPT-4 generation.
Chat defaults are unchanged; no cross-provider vector fallback. See the
[source workflow](puranic-context.md#hanumanbhima-reviewed-source).

**Hanuman Aarti, 2026-12-28 (#116):** retain the existing `gpt-6.2-sol`
Responses text profile (low reasoning) after a three-couplet pilot and assistant
editorial review of all twelve couplets. Retain both registered embedding models.
No media model selected. See [Aarti source/review notes](../guides/hanuman-aarti-text.md)
for review limits, corrections and evidence.

**Maruti Stotram, 2026-12-28 (#89):** retained `gpt-6.2-sol` for seventeen
Marathi text drafts after a three-verse pilot, with assistant editorial review
and recorded corrections. Retained both registered embedding models. No new
model selected; pronunciation/media work remains in #109. See
[publication notes](../guides/maruti-stotram-text.md) and linked evidence.

- Runtime: [chat defaults](../../_data/chat.yml), [chat profiles](../../_data/chat-providers.json), [embedding defaults](../../_data/embeddings.yml), [embedding profiles](../../_data/embedding-providers.json), [indexes](../../_data/embedding-indexes.json).
- Chat: [setup](../guides/chat-provider-switching.md), [initial comparison](../guides/lightning-initial-results.md), [Guidance results](../evidence/guidance-grounding.md).
- Content: [Panchmukhi publication evidence](../evidence/panchmukhi-hanuman-kavacham.md), [model evaluation](../guides/sundar-kaand-model-evaluation.md), [Sundar Kaand](../guides/sundar-kaand-text-generation.md), [Stuti](../guides/hanuman-stuti-text.md), [Kavacham](../guides/hanuman-kavacham-text.md), [Pancharatnam](../guides/hanumat-pancharatnam-text.md).
- Embeddings: [configuration and validation](../guides/embedding-provider-switching.md).
