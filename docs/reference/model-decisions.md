# Model decisions

Last reviewed: 2026-12-26.

This is the single decision record for all model workflows. Record choices,
rejections, recommendations and status changes here; guides link here for the
decision and retain only procedures and detailed evidence. A proposed change is
not an applied configuration change.

Model choices apply to a specific workflow. A successful chatbot deployment does
not establish accuracy for translating Awadhi or generating verse explanations.
A model selected for reviewed content generation is not automatically a chat
model or a replacement for query embeddings.

## Current choices

| Workflow | Model | Decision and limits |
| --- | --- | --- |
| Ask Hanuman chatbot default and direct browser-key mode | OpenAI: `gpt-5.4-mini` | Selected by the owner for PR #92 after the latest English/Hindi Guidance pilot; configured in this branch, effective on publication. Broader quality work continues under #53. |
| Experimental chat alternative | NVIDIA API Catalog (build.nvidia.com): `nvidia/nemotron-3.5-lightning-30b-a3b` | Replaced as the site default in PR #92 after unsupported claims and a Hindi JSON failure. Remains selectable for explicit testing. |
| Chat alternative | NVIDIA API Catalog: `nvidia/nemotron-3-ultra-550b-a55b` | Selectable alternative; latest availability check below. Its grounding also needs improvement; it is not an automatic fallback. |
| Reviewed verse text | OpenAI: `gpt-6.2-sol` | Ten reviewed Sundar Kaand entries, four Stuti shlokas, seventeen Kavacham shlokas and six Pancharatnam verses. Further generation requires review; this is not approval for unattended bulk generation or a site chat model change. |
| Default query and passage embeddings | OpenAI: `text-embedding-3-small` | Remains the configured embedding model. Changing the chat model does not change embeddings or indexes. |
| Alternative embeddings | Hugging Face: `sentence-transformers/paraphrase-multilingual-mpnet-base-v2` | Selectable with its matching index. No default change; complete coverage alone does not establish retrieval quality. |
| Deferred embeddings | Amazon Bedrock: `cohere.embed-multilingual-v3` | Disabled until published-page coverage and live retrieval validation under #41 are complete. |
| Guidance reranking, PR #92 | The selected chat model | Reuses the chat profile; this does not select a dedicated reranking model. |

Public chat uses public NVIDIA/OpenAI accounts. Internal NVIDIA Inference Hub is
excluded from public deployment. There is no automatic cross-provider fallback.

`nvidia/nemotron-3.5-embed-1b` ([#48](https://github.com/sanatan-learnings/hanuman-gpt/issues/48))
and `nvidia/nemotron-3.5-rerank-1b` ([#49](https://github.com/sanatan-learnings/hanuman-gpt/issues/49))
remain retrieval-evaluation proposals, not approved default replacements.

Runtime defaults live in [`_data/chat.yml`](../../_data/chat.yml) and
[`_data/embeddings.yml`](../../_data/embeddings.yml). Chat API profiles live in
[`_data/chat-providers.json`](../../_data/chat-providers.json); embedding models
and matching indexes live in
[`_data/embedding-providers.json`](../../_data/embedding-providers.json) and
[`_data/embedding-indexes.json`](../../_data/embedding-indexes.json).
These files determine actual behavior; this document records the decisions and
their limits. Valid saved browser preferences can override site defaults.

## Chat selection and availability

**Selected default for PR #92, 2026-12-26:** OpenAI `gpt-5.4-mini`.
The [latest English/Hindi fear pilot](../evidence/guidance-grounding/README.md#reader-focused-guidance-pilot-december-26)
produced guidance closer to the intended style with OpenAI; Lightning still had
grounding and formatting failures. A lower-temperature Lightning experiment
failed validation and was reverted. The owner requested the previously working
model as the default. This small pilot is not broad quality certification:
Hinglish, follow-ups, citation support and answer length remain evaluation work
under #53. Valid saved provider/model preferences remain respected; a returning
user who explicitly selected NVIDIA must select OpenAI or clear that override.
No provider profile, embedding model or index changes accompany this selection.

**Ultra availability, 2026-12-26:** the public model-list API returned HTTP 200
and listed the configured Ultra ID, but a minimal inference request returned
HTTP 404 using the existing NVIDIA key. The owner's signed-in Ultra playground
reported that the model was unavailable due to high demand. Treat this as an
availability blocker, not an answer-quality failure or proof that a new key is
needed. The latest Guidance comparison covers Lightning and OpenAI; retry Ultra
when service is available. This availability check did not change runtime settings.
See the [availability record](../evidence/guidance-grounding/ultra-availability.json).

## Models not selected for Sundar Kaand text generation

These findings concern offline verse enrichment, not a separate decision to
remove a model from the chatbot.

| Tested model | Decision |
| --- | --- |
| `nvidia/nemotron-3.5-lightning-30b-a3b` | Rejected draft: substantive Awadhi meaning, chronology and source-word errors. Chat experiments do not change this workflow-specific finding. |
| `nvidia/nemotron-3.5-super-vl-120b-a12b` | The initial one-passage preference was superseded: not selected after seven of nine additional entries had substantive meaning or narrative errors. |
| `qwen/qwen4-35b-a3b` | Rejected for the pilot following language, grounding and transliteration problems. |
| `nvidia/nemotron-3-ultra-550b-a55b` | Excluded from offline enrichment under the owner's cost preference; its chat role is a separate decision. |

The earlier `google/gemma-3-12b-it` / `z-ai/glm-5.3-flash` comparison proposal remains untested,
not an approved replacement or a finding of Awadhi suitability. Other catalog
entries and model IDs in setup examples do not establish approval. Reusing a
rejected profile requires an explicit reevaluation decision recorded here.

## References

<<<<<<< HEAD
- Chat: [configuration](../guides/chat-provider-switching.md), [initial comparison](../guides/lightning-initial-results.md) and [latest Guidance evidence](../evidence/guidance-grounding/README.md).
- Content generation: [model evaluation](../guides/sundar-kaand-model-evaluation.md), [Sundar Kaand workflow](../guides/sundar-kaand-text-generation.md), [Stuti workflow](../guides/hanuman-stuti-text.md) and [Kavacham workflow](../guides/hanuman-kavacham-text.md).
=======
- Chat: [configuration](../guides/chat-provider-switching.md) and [evaluation results](../guides/lightning-initial-results.md).
- Content generation: [model evaluation](../guides/sundar-kaand-model-evaluation.md), [Sundar Kaand workflow](../guides/sundar-kaand-text-generation.md), [Stuti workflow](../guides/hanuman-stuti-text.md) and [Kavacham workflow](../guides/hanuman-kavacham-text.md) and [Pancharatnam workflow](../guides/hanumat-pancharatnam-text.md).
>>>>>>> origin/main
- Embeddings: [configuration](../guides/embedding-provider-switching.md).

Update this record when a model decision changes; keep detailed evidence and
operating instructions in the linked guides.
