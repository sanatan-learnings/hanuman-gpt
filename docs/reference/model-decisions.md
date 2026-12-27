# Model decisions

Last reviewed: 2026-12-26.

Model choices apply to a specific workflow. A successful chatbot deployment does
not establish accuracy for translating Awadhi or generating verse explanations.
A model selected for reviewed content generation is not automatically a chat
model or a replacement for query embeddings.

## Current choices

| Workflow | Model | Decision and limits |
| --- | --- | --- |
| Ask Hanuman chatbot default | NVIDIA API Catalog (build.nvidia.com): `nvidia/nemotron-3.5-lightning-30b-a3b` | Configured default after owner browser testing and PR #52. Known Hindi/Hinglish and grounding weaknesses remain; this is not a general quality pass. |
| Chat alternative | NVIDIA API Catalog: `nvidia/nemotron-3-ultra-550b-a55b` | Selectable alternative; latest availability check below. Its grounding also needs improvement; it is not an automatic fallback. |
| Chat manual recovery | OpenAI: `gpt-5.4-mini` | Selectable recovery option and the model used by direct browser-key mode. No automatic cross-provider fallback. |
| Reviewed verse text | OpenAI: `gpt-6.2-sol` | Ten reviewed Sundar Kaand entries, four Stuti shlokas and seventeen Kavacham shlokas. Further generation requires review; this is not approval for unattended bulk generation or a site chat model change. |
| Default query and passage embeddings | OpenAI: `text-embedding-3-small` | Remains the configured embedding model. Changing the chat model does not change embeddings or indexes. |

Runtime defaults live in [`_data/chat.yml`](../../_data/chat.yml) and
[`_data/embeddings.yml`](../../_data/embeddings.yml). Chat API profiles live in
[`_data/chat-providers.json`](../../_data/chat-providers.json); embedding models
and matching indexes live in
[`_data/embedding-providers.json`](../../_data/embedding-providers.json) and
[`_data/embedding-indexes.json`](../../_data/embedding-indexes.json).
These files determine actual behavior; this document records the decisions and
their limits. Valid saved browser preferences can override site defaults.

**Ultra availability, 2026-12-26:** the public model-list API returned HTTP 200
and listed the configured Ultra ID, but a minimal inference request returned
HTTP 404 using the existing NVIDIA key. The owner's signed-in Ultra playground
reported that the model was unavailable due to high demand. Treat this as an
availability blocker, not an answer-quality failure or proof that a new key is
needed. The latest Guidance comparison covers Lightning and OpenAI; retry Ultra
when service is available. Defaults and settings are unchanged.
See the [availability record](../evidence/guidance-grounding/ultra-availability.json).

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

## References

- Chat: [configuration](../guides/chat-provider-switching.md) and [evaluation results](../guides/lightning-initial-results.md).
- Content generation: [model evaluation](../guides/sundar-kaand-model-evaluation.md), [Sundar Kaand workflow](../guides/sundar-kaand-text-generation.md), [Stuti workflow](../guides/hanuman-stuti-text.md) and [Kavacham workflow](../guides/hanuman-kavacham-text.md).
- Embeddings: [configuration](../guides/embedding-provider-switching.md).

Update this summary when a model decision changes; keep detailed evidence and
operating instructions in the linked guides.
