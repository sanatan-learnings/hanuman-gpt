# Guidance evaluation summary

Public English/Hindi checks, December 25–26, 2026. These were small pilots,
not a comprehensive quality benchmark. Machine-readable experiment reports are
kept outside the repository; this summary retains successes and failures.

## Retrieval findings

The initial comparison used 220 published passages per language and matching
OpenAI/Hugging Face query vectors. Hugging Face inference ran locally; its hosted
endpoint was not tested.

- With OpenAI embeddings, Chalisa chaupai 22 ranked twelfth for English fear
  (about 0.268), below the initial dense-only relative cutoff. Reranking the
  candidate pool subsequently selected it without a reserved collection slot.
- Hugging Face's English fear selection included Chalisa chaupai 22. Hindi
  topical ranking remained uneven; coverage does not establish relevance.
- Dense thresholds missed an unrelated Hindi control with OpenAI. A subsequent
  Lightning reranking check rejected that question without generating an answer.

## Reader-focused guidance pilot, December 26

| Model | Observations |
| --- | --- |
| OpenAI GPT-5.4 mini | English/Hindi fear answers passed source-ID and format validation and offered practical guidance tied to the passages. The English answer exceeded the requested length; broader grounding and language review remain necessary. |
| Nemotron 3.5 Lightning | Some answers passed the source contract, but included unsupported devotional advice, first-person narration or invented habits and motives. The final Hindi check failed JSON parsing. |

Intermediate prompt attempts also failed JSON/schema validation or hit the
output limit. A lower-temperature Lightning experiment failed validation and
was reverted. Passing the source contract did not establish semantic accuracy.

## Ultra availability

On December 26, the public model-list API returned HTTP 200 and included
`nvidia/nemotron-3-ultra-550b-a55b`. A minimal inference request returned HTTP
404; the owner's signed-in playground reported unavailability due to high
demand. No latest Ultra answer-quality comparison was possible.

## Application checks and reproduction

Desktop English/mobile Hindi browser checks used real indexes and published
exports with mocked inference. They verified one visible Sources section, only
cited cards, exact quotations, language-preserving links, rejected invalid
references and no horizontal overflow. Automated regressions cover follow-ups;
these checks do not certify live answer quality.

Use the [public fixtures](../../../tests/fixtures/guidance-retrieval.json) and
[evaluation commands](../../guides/guidance-retrieval.md) to generate fresh
reports outside the repository. Model selections and their limits live only in
[model decisions](../../reference/model-decisions.md).
