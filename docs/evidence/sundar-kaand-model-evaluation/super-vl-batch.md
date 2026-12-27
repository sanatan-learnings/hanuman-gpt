# Super VL: remaining nine pilot entries

On 2026-12-23, the same controlled Super VL profile was used for canonical
positions **37–45**, following the earlier position-36 test. All nine requests
completed with `finish_reason=stop`; no automatic retries were made. The SDK
was the isolated PR #158 checkout at `748898e`, not a released consumer upgrade.
These are preserved generated snapshots, **not approved verse pages**.

## Execution and structural results

- Requested model: `nvidia/nemotron-3.5-super-vl-120b-a12b`.
- NVIDIA OpenAI-compatible endpoint; temperature 0.3, output cap 8,192 tokens,
  `stream=false`, `reasoning_effort=none`.
- Two concurrent requests maximum; 180-second per-request timeout.
- Nine successful requests in approximately **181 seconds** of batch wall time.
  Individual CLI durations ranged from **20.39 to 95.74 seconds**.
- Provider usage: **10,909 input / 17,209 output tokens**, zero reported
  reasoning tokens. Dollar cost is unknown; this is not a billing estimate.
- **9/9** canonical Devanagari strings and verse types match exactly.
- **9/9** contain both language fields for literal translation, interpretation,
  story, teaching, and when-to-use, plus a nonempty transliteration.
- **6/9** cover every source word in both phonetic and word-meaning lists under
  the documented punctuation/whitespace token check. All three chhanda entries
  have missing or substituted source words. This check does not verify meanings.
- One transliteration contains a replacement character (`�`); another Hindi
  interpretation contains the English word `coexist`.

[Request metadata and usage](super-vl-batch/evaluation.json) and
[complete structural checks](super-vl-batch/structural-review.json) are preserved separately.
Metadata includes the canonical-file SHA-256. Canonical equality is checked
against the SDK page's copied source text; it does not demonstrate translation
accuracy or that the model independently reproduced every source word.

## Editorial findings

This is an initial assistant review, not an independent scholarly translation
review. The following failures are visible in the preserved outputs. Seven
entries have substantive meaning or narrative problems; the remaining two also
need editorial work. No entry in this batch has been approved for publication.

| Position / snapshot | Findings and required review |
| --- | --- |
| 37 / [chaupai-32](super-vl-batch/chaupai-32.generated.json) | Glosses `उतंग` as “crossed/gone beyond” instead of lofty/high. Both literal translations invent crossing/approaching action; the verse describes Lanka's height, surrounding sea, and shining golden fort. `कर` is also treated as “doing,” producing “doing supreme radiance.” Rewrite translations and dependent explanation. |
| 38 / [chhanda-01](super-vl-batch/chhanda-01.generated.json) | Overall city/army description is recognizable, but phonetics omit `बिधि` and `बहुरूप`; the meaning list substitutes `विधि`. Transliteration includes `ga�nai`, Sanskritizes source spellings, and loses other distinctions. Review military vocabulary and phrasing such as “herds.” |
| 39 / [chhanda-02](super-vl-batch/chhanda-02.generated.json) | `माल` is glossed as “garlands” in a wrestling context; `भिरहिं` becomes “tremble/fear” instead of grappling/fighting. The maidens' description is parsed as a list of separate men, serpents, gods, musicians, and maidens. Story prematurely depicts infiltration; Hindi includes `coexist`. Word lists substitute/omit `बिधि`. Rewrite affected meanings and explanations. |
| 40 / [chhanda-03](super-vl-batch/chhanda-03.generated.json) | `रच्छहीं` becomes “spread/pervade” rather than guarding. `रघुबीर सर तीरथ` becomes a “lake-pilgrimage,” losing the reference to Rama's arrows. The literal translation makes the wicked demons part of the food list rather than its agents. Word lists omit source `तीरथ` or substitute `तीर्थ`. Substantial rewrite required. |
| 41 / [doha-03](super-vl-batch/doha-03.generated.json) | `पइसार` is glossed as “chaos/destruction”; both literal translations say Hanuman will cause destruction. The passage describes his plan to enter the city in a tiny form at night. The story's covert-entry account contradicts its own literal translation. |
| 42 / [chaupai-33](super-vl-batch/chaupai-33.generated.json) | Literal translations are broadly consistent with the supplied passage. Source transliteration still needs repair: `कपि` becomes `kapī`, `लंकहि` becomes `laṅkahī`, and `चलेउ` becomes `calēu`. No independent linguistic approval is implied by this initial review. |
| 43 / [chaupai-34](super-vl-batch/chaupai-34.generated.json) | `निंदरी` is read as “sleepy one,” producing an invented description repeated in both stories and interpretations. In context Lankini challenges Hanuman for disregarding her. Rewrite the dialogue and dependent explanations. |
| 44 / [chaupai-35](super-vl-batch/chaupai-35.generated.json) | Assigns Lankini's speech to Hanuman and invents an allegory identifying his “food” with recovering Sita. The literal translations trail off or are incoherent. The supplied sequence establishes that Lankini is speaking and claiming thieves as her food. Rewrite both translations, stories, and interpretations. |
| 45 / [chaupai-36](super-vl-batch/chaupai-36.generated.json) | Story falsely places the blow during destruction of Lanka after meeting Sita; this is the Lankini encounter on entry. `बमत` and `ढनमनी` are mistranslated as flowing blood/resounding ground, losing the struck demoness vomiting blood and staggering/falling. Rewrite literal translations and context; repair IAST (`मुठिका`, `ढनमनी`). |

The snapshots retain raw SDK navigation and image defaults to preserve evidence.
Those references are not evidence of available media or assembled navigation.
No images or audio were requested. Raw API final answers and execution logs
remain in temporary local evaluation storage; credentials and provider reasoning
traces are not included here.

## Findings after expanding the sample

The resulting workflow decision is recorded in
[model decisions](../../reference/model-decisions.md); this report preserves
the expanded sample and its review findings.

The first target's promising result did **not** generalize across these nine
entries. Super VL can supply drafts, but this profile is not ready for unattended
Sundar Kaand enrichment. All nine need editorial work, including substantial
corrections in seven. Successful API calls or structural checks do not establish
accuracy across the remaining collection.

Before further generation, improve the grounding for Awadhi vocabulary and
narrative speakers, then reevaluate these failing cases. Keep deterministic
source text/transliteration and word coverage separate from generated explanation
where possible. SDK PR #158's release is still required for a supported consumer
workflow; releasing it alone will not correct these model-content errors.

No new `_verses` pages were added. The original 35 pages and definitive source
are unchanged. The earlier position-36 assistant-edited draft remains a separate
artifact; none of these nine snapshots was silently repaired.
