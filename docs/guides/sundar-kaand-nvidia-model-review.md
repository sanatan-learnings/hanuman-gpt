# NVIDIA model catalog review for Sundar Kaand

Subsequent result: the [completed OpenAI-hosted comparison](../evidence/sundar-kaand-model-evaluation/openai-comparison/README.md)
supports GPT-6.2 Sol for a further reviewed batch among the tested profiles.
That model was invoked directly through OpenAI, not through NVIDIA. The NVIDIA
catalog/language findings below remain a record of this review.

Checked on **2026-12-23** using an authenticated, read-only `GET /v1/models` at
`https://integrate.api.nvidia.com/v1`. The response returned **33 model IDs**.
The [catalog snapshot](../evidence/sundar-kaand-model-evaluation/nvidia-catalog-2026-12-23.json)
contains IDs only; no credentials. Catalog presence is not a successful
inference test, a price quote, or a guarantee of continued access. No generation
calls were made for this review.

## Finding

No current candidate can be selected as proven suitable for literary Awadhi
on the documentation and project evidence reviewed. No explicit Awadhi quality
benchmark or Sundar Kaand translation evaluation was located for these
candidates. This does not establish that they cannot process Awadhi. Hindi
support, Devanagari tokenization, multilingual claims, and coding/reasoning
benchmarks do not establish accurate interpretation of this source.

Fourteen general generation candidates and one dedicated translator were
considered below. The other eighteen models were screened by their specialist
purpose. No model-quality ranking was inferred from parameter count.

| Current model ID | Language/task evidence | Assessment |
| --- | --- | --- |
| [`google/gemma-3-12b-it`](https://gemma.ai/models/gemma-3/) | Broad multilingual; Google documents over 140 languages. No verified Awadhi-specific evaluation located. | Include in a small comparison; not selected. |
| [`google/gemma-3-4b-it`](https://gemma.ai/models/gemma-3/) | Same broad family claim; no demonstrated Awadhi accuracy here. | Lower priority than the 12B variant for the initial comparison; no measured quality ranking implied. |
| [`minimaxai/minimax-m3.1-flash`](https://build.nvidia.com/minimaxai/minimax-m3.1-flash/modelcard) | Card emphasizes coding/agents/multimodal tasks; no explicit Awadhi evidence located. | Unproven; no language-specific basis to prioritize. |
| [`moonshotai/kimi-k3.1-pro`](https://build.nvidia.com/moonshotai/kimi-k3_1-pro/modelcard) | Card emphasizes reasoning/agents/document QA; no explicit Awadhi evidence located. | Possible general model comparison; no demonstrated language advantage. |
| [`nvidia/nemotron-3-nano-omni-30b-a3b-reasoning`](https://build.nvidia.com/nvidia/nemotron-3-nano-omni-30b-a3b-reasoning/modelcard) | Card emphasizes video/audio/document understanding; no explicit Awadhi evidence located. | Not a priority for text-only enrichment. |
| [`nvidia/nemotron-3-ultra-550b-a55b`](https://build.nvidia.com/nvidia/nemotron-3-ultra-550b-a55b/modelcard) | Supported-language list explicitly includes Hindi; Awadhi suitability unverified. | Keep excluded under the owner's cost preference; no new calls. |
| [`nvidia/nemotron-3.5-bolt-e4b`](https://build.nvidia.com/nvidia/nemotron-3.5-bolt-e4b/modelcard) | Exact E4B endpoint card lists English, Spanish, French, German, Italian and Japanese; no explicit Hindi or Awadhi support. Do not substitute the language claims of Bolt 74B. | Not prioritized. |
| [`nvidia/nemotron-3.5-lightning-30b-a3b`](https://build.nvidia.com/nvidia/nemotron-3.5-lightning-30b-a3b/modelcard) | Existing project trial failed meaning, vocabulary and chronology checks. | Not selected for offline verse enrichment; no retry requested. |
| [`nvidia/nemotron-3.5-super-vl-120b-a12b`](https://build.nvidia.com/nvidia/nemotron-3.5-super-vl-120b-a12b/modelcard) | Expanded project trial found substantive errors in seven of nine additional entries. | Not selected; no retry requested. |
| [`qwen/qwen4-35b-a3b`](https://build.nvidia.com/qwen/qwen4-35b-a3b/modelcard) | Rejected by project owner after project-specific content failures. | Do not retry without explicit reevaluation. |
| [`stepfun-ai/step-5-preview`](https://build.nvidia.com/stepfun-ai/step-5-preview/modelcard) | Card emphasizes software/agentic/professional work; no explicit Awadhi evidence located. | Unproven; no language-specific basis to prioritize. |
| [`thinkingmachines/inkling-2-mini`](https://build.nvidia.com/thinkingmachines/inkling-2-mini/modelcard) | Card states English and general multilingual support, without Awadhi-specific evidence. | Unproven; no language-specific basis to prioritize. |
| [`thinkingmachines/inkling-2-small`](https://build.nvidia.com/thinkingmachines/inkling-2-small/modelcard) | Card states English and general multilingual use, without Awadhi-specific evidence. | Possible comparison model; no demonstrated language advantage. |
| [`z-ai/glm-5.3-flash`](https://build.nvidia.com/z-ai/glm-5-3-flash/modelcard) | Card documents reasoning and cost-sensitive serving; no explicit Awadhi evidence located. | Retain as an experimental comparator, not an Awadhi-qualified selection. |
| [`nvidia/riva-translate-4b-instruct-v2`](https://build.nvidia.com/nvidia/riva-translate-4b-instruct-v2/modelcard) | Explicit translation-language list includes Hindi but not Awadhi. | Not a replacement for the full explanation/story/gloss generation task. Could be evaluated separately for modern Hindi/English translation only. |

## Remaining models

These are purpose-specific retrieval/embedding, classification/decision,
safety, detection, calibration, physical/video reasoning, or coding models.
Their inclusion in the API list supplies no evidence for choosing them as an
Awadhi commentary generator. Coding models may generate prose; their task
focus is not itself a proof of inability.

- `bigcode/starcoder2-15b`
- `fastino/gliner2-pii`
- `nvidia/ai-synthetic-video-detector`
- `nvidia/cosmos-reason2-8b`
- `nvidia/embed-qa-4`
- `nvidia/ising-calibration-1.5-31b`
- `nvidia/llama-3.1-nemoguard-8b-topic-control`
- `nvidia/llama-3.1-nemotron-safety-guard-8b-v3`
- `nvidia/llama-3.2-nemoretriever-1b-vlm-embed-v1`
- `nvidia/llama-3.2-nv-embedqa-1b-v1`
- `nvidia/nemotron-3.5-decision-8b`
- `nvidia/nemotron-3.5-embed-1b`
- `nvidia/nemotron-3.5-embed-8b`
- `nvidia/nv-embedqa-mistral-7b-v2`
- `nvidia/nvclip`
- `perplexity-ai/pplx-decider-v1.3`
- `poolside/laguna-xs-2.1`
- `snowflake/arctic-embed-l`

## OpenAI and ChatGPT

No `openai/` model appeared in the live response for this key. NVIDIA has catalog
pages for OpenAI's open-weight [`gpt-oss-120b`](https://build.nvidia.com/openai/gpt-oss-120b)
and [`gpt-oss-20b`](https://build.nvidia.com/openai/gpt-oss-20b). Both pages mark
the free hosted endpoint **deprecated**, with partner/self-hosted deployment
options. Do not treat an old catalog page as a currently callable shared endpoint.

[OpenAI describes gpt-oss as an open-weight model family](https://openai.com/index/introducing-gpt-oss/).
It is distinct from the ChatGPT product and proprietary GPT models. The current
NVIDIA list does not offer a ChatGPT/proprietary OpenAI model through our
configured endpoint. Using an OpenAI-compatible API protocol does not establish
which company developed the selected model.

## Recommendation

The earlier GLM recommendation was based on availability and suitability for a
cost-conscious experiment; it was not supported by Awadhi-specific evidence.
Compare **Gemma 3 12B** and **GLM-5.3-Flash** on the same existing hard cases
before choosing either. Google's [Gemma 3 card](https://gemma.ai/models/gemma-3/)
documents broad multilingual support; NVIDIA's [GLM card](https://build.nvidia.com/z-ai/glm-5-3-flash/modelcard)
documents reasoning and cost-sensitive serving. Neither source proves Awadhi
accuracy, and this proposed comparison is not a claim that either will pass.

Keep Ultra excluded under the existing cost preference; Qwen, Lightning and
Super VL remain not selected for this workflow. No model or SDK settings were
changed by this review.

A stronger scalable workflow may require a separately approved, licensed
translation/commentary or an expert-reviewed Awadhi glossary for grounding.
The definitive verse text establishes what to reproduce; by itself it does not
establish every word meaning or interpretation. Do not silently promote a
generated gloss into a reference authority.
