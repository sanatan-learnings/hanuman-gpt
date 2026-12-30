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

Use the [public fixtures](../../tests/fixtures/guidance-retrieval.json) and
[evaluation commands](../guides/guidance-retrieval.md) to generate fresh
reports outside the repository. Model selections and their limits live only in
[model decisions](../reference/model-decisions.md).


## Answer-quality checklist (#53)

December 29, 2026: ten controlled public scenarios, thirteen turns, using verified
published English/Hindi records and the configured default. Assistant editorial
review compared each accepted answer with its saved source snapshots. This tests
answer quality and follow-ups, not retrieval recall or a cross-model comparison.

| Observation | Change / recheck |
| --- | --- |
| An initial English answer reached 158 words. | Enforced 150 words across all prose fields; tightened the prompt. Revised substantive answers were 47–99 words. |
| Hindi service advice invented a motive about avoiding praise. | Separated supported conduct from proposed modern application. The revised answer cited eagerness to serve without inventing that motive. |
| An English reply contained an Arabic word; Hinglish mixed scripts inside a word. | Added script checks to the evaluator and clearer language instructions. Two final Hinglish repeats used Roman script, 83 words each. |
| A repeat prescribed saying something three times without source support. | Explicitly prohibited invented ritual counts/schedules; neither final repeat included one. |
| Follow-ups, a Hindi language switch and an unrelated topic. | Reverified current-language records, retained the humility lesson, then abstained on the unrelated question. |
| Invented breathing habit, absent Sanskrit dialogue and no evidence. | All abstained; empty evidence made no inference calls. The missing-Sanskrit fallback now uses Roman Hindi cues. |

The thirteen-turn revised run passed twelve contract/script expectations; the
remaining mixed-script Hinglish case prompted the targeted repeats above. Final
editorial review found no invented episode, quotation, ritual count or physical
safety guarantee in the affected repeats. Hinglish phrasing remained uneven
(including “kriz”), and respectful register varied. This is a small assistant
review, not independent editorial approval or proof that every future answer is
grounded. No automatic validator establishes semantic support; the known-claim
filter is deliberately narrow. Further repetitions and reader review remain useful.

Reports contain public questions, verified source snapshots, accepted answers,
prompt hashes and timing/usage; invalid raw outputs are omitted. They remain
outside the repository. Reproduce with the [quality command](../guides/guidance-retrieval.md#check-answer-quality-and-follow-ups).
Model status remains in [model decisions](../reference/model-decisions.md).


Validation: 146 Node tests and a Jekyll build passed. Eight English/Hindi
browser checks (desktop/mobile, both enabled embedding indexes) passed search,
local source attribution, citations and follow-ups using real site data and
mocked chat/embedding responses; they do not add live retrieval evidence.


PR #138 review fixes: neutral fallback now honors explicit English/Hindi/register
requests before Roman-Hindi cues, ignores mere mentions or rejections of Hinglish,
and requires a cue beyond the English words “main” and “mere”. Regression cases
cover both review findings; all 147 Node tests pass.
