# OpenAI-hosted Sundar Kaand comparison — completed

On 2026-12-23, **GPT-6.2 Sol completed all ten requested passages** through the
OpenAI Responses API. Initial assistant review found substantially better
translation, speaker attribution, and chronology than the tested Super VL
profile. **Recommend GPT-6.2 Sol for the next reviewed text-generation batch.**
This recommendation is limited to the tested profiles and passages; it does
not establish collection-wide accuracy or approve unattended publication.

The proposed content PR now assembles these ten outputs into text-only pages.
[Every publication edit](publication-edits.json) is recorded separately; the
generated snapshots below remain unchanged. The [pilot guide](../../../guides/sundar-kaand-text-generation.md)
describes coverage and publication checks.

The earlier HTTP 401 authentication blocker is resolved. All ten generation
requests returned HTTP 200 with status `completed`, using the updated local
credential. Credentials are not included in the evidence.

## Execution and evidence

- Requested and returned model: `gpt-6.2-sol`.
- Endpoint: `https://api.openai.com/v1/responses`.
- Targets: canonical positions 36–45, exactly the ten Super VL pilot targets:
  six chaupais, three chhanda stanzas, and one doha.
- Same system/user prompt and up to two canonical neighbors per side, from
  isolated SDK PR #158 checkout `748898e7b7bab3b48c16d0b94cdec215ae08cdca`.
  No expected answers or editorial corrections were added to the prompt.
- `reasoning.effort=low`, `max_output_tokens=8192`, `stream=false`, `store=false`;
  temperature omitted. Serial requests, 180-second timeout, no automatic retries.
- Ten completed requests; no generation failures or truncations. Sum of request
  durations: **264.53 seconds**; individual requests: **19.58–40.62 seconds**.
- Provider usage: **11,086 input / 19,129 output tokens**, **zero reported
  reasoning tokens**. Input details report 8,007 cache-write tokens and zero
  cached-read tokens.
- Approximately **$0.22 at published standard list prices**, using a conservative
  illustration charging *all* input at the $2.50/M 30-minute cache-write rate
  and all output at $10/M. This slightly overstates ordinary uncached-input
  pricing, applies no cache-read discount, and is not an invoice or verified
  account rate. [OpenAI model/pricing documentation](https://developers.openai.com/api/docs/models/gpt-6.2-sol).

[Plan and prompt hashes](plan.json), [per-request metadata and usage](evaluation.json),
and [structural checks](structural-review.json) are preserved separately. The
snapshots below are unedited SDK-parsed content dictionaries, not published
verse pages. Final API answer text and the prepared requests remain in the local
run directory; provider reasoning traces were not preserved.

The local harness is `/private/tmp/run-openai-sundar-pilot.py`, and the run
artifacts are `/private/tmp/sundar-openai-comparison-pkmwlfl9`. It sends the SDK's
unchanged prompt through Responses and feeds the final answer back through the
unchanged SDK parser. This is an evaluation adapter, not a released SDK feature.

## Structural verification

- **10/10** retain canonical Devanagari exactly. The SDK copies that string from
  the canonical file; this check alone does not demonstrate model accuracy.
- **10/10** populate both language fields for literal translation,
  interpretation, story, teaching, and when-to-use.
- **10/10** cover every source word in both phonetic and meaning lists, with no
  substituted source spellings under the punctuation/whitespace-token check.
- **10/10** have nonempty bilingual titles and single-line transliteration;
  no replacement characters or placeholder text were found.
- No Latin-word contamination was flagged in the checked Hindi sections or
  glosses. This is a review aid, not a complete language-identification test.

These are deterministic structure/source checks, not a scholarly translation
certification. Pronunciation guidance, IAST conventions, and interpretations
still need editorial review.

## Initial editorial review of all ten outputs

| Position / unedited snapshot | Observation | Follow-up |
| --- | --- | --- |
| 36 / [chaupai-31](chaupai-31.generated.json) | Captures the mountain viewpoint and the extraordinary fortress beyond description; source-faithful `dekhī` and `biseṣī`; no foreign word in Hindi. | Review pronunciation conventions and devotional wording before publication. |
| 37 / [chaupai-32](chaupai-32.generated.json) | Correctly glosses `उतंग` as high/lofty and `कर` as a possessive marker. Both literal translations describe the city and rampart, without inventing a new ocean-crossing action. | Interpretation says the “preceding verse” emphasizes the Lord's power; that is the earlier context at position 35, not the immediate predecessor at 36. Correct the reference in both languages. |
| 38 / [chhanda-01](chhanda-01.generated.json) | Preserves all 33 source-word entries, including `बिधि` and `बहुरूप`; no corrupted `ga�nai`. Explains `को गनै` as “who could count them?” and military groups in context. | Standardize pronunciation notation and stress guidance. |
| 39 / [chhanda-02](chhanda-02.generated.json) | Identifies `माल` as wrestlers and `भिरहिं` as grappling; correctly groups the maidens' description. Keeps the city-entry decision in the following context and has no `coexist` in Hindi. | Review specialized glosses and pronunciation conventions. |
| 40 / [chhanda-03](chhanda-03.generated.json) | Correctly describes guarding, the demons as agents of devouring, and Rama's arrows as a sacred ford. Preserves source `तीरथ` and `मानषु` rather than silently normalizing them. | Any question about the source spelling `मानषु` belongs to a separate source-editorial review; canonical text was not changed. |
| 41 / [doha-03](doha-03.generated.json) | `पइसार` is entry, not destruction. Explicitly distinguishes Hanuman's decision from the entry itself. | Normal editorial review. |
| 42 / [chaupai-33](chaupai-33.generated.json) | Tiny form, remembrance, and movement toward Lanka are correctly sequenced; `kapi`, `laṃkahi`, and `caleu` preserve source vowel lengths. | Standardize the relationship between graphemic transliteration and pronunciation notation. |
| 43 / [chaupai-34](chaupai-34.generated.json) | Lankini challenges Hanuman for disregarding her; no “sleepy one” invention. | The breakdown emphatically reads `कह` as “where,” excluding “says.” Flag that word-level grammatical claim for reference/expert review; the sentence-level challenge is coherent. Do not treat the model's exclusive claim as established. |
| 44 / [chaupai-35](chaupai-35.generated.json) | Correctly assigns the speech to Lankini, identifies thieves as her food, and keeps the confrontation before supplication. No invented Hanuman/Sita food allegory. | Normal editorial review. |
| 45 / [chaupai-36](chaupai-36.generated.json) | Correctly identifies the Lankini blow and her vomiting blood and falling; does not place the scene after meeting Sita. | Remove the unnecessary Hindi recitation aside “इसका दोहा नहीं, चौपाई के रूप में” before publication. Review pronunciation guidance. |

No major sentence-level translation or narrative failures comparable to those
logged for Super VL were observed in this initial review. This is an assistant
assessment of a small contiguous sample, not a measured error rate against an
independently annotated gold standard. All generated snapshots remain unedited.

## Comparison and decision

Compare against the **original generated** Super VL outputs, not the manually
corrected first Super VL draft:

| Check on the nine shared expanded-pilot entries (positions 37–45) | Super VL | GPT-6.2 Sol |
| --- | --- | --- |
| Complete source text and bilingual section presence | 9/9 | 9/9 |
| Complete source-word coverage in both lists | 6/9 | 9/9 |
| Known substantive meaning/context failures from initial review | Seven entries required substantive corrections | Those seven failure patterns were not reproduced; editorial issues remain |
| Readiness | Not selected for this workflow | Preferred among tested profiles for a further reviewed batch |

[Super VL findings and preserved outputs](../super-vl-batch/README.md) document
the comparison cases. Lightning and Qwen remain not selected under the existing
project decisions. Gemma 3 12B and GLM-5.3-Flash have not been tested here, so this
run does not rank GPT-6.2 Sol against them or every model in the NVIDIA catalog.

API type, reasoning setting, temperature handling, serving conditions, and
concurrency differ. The reported reasoning-token count is zero for this run,
but the configured reasoning profiles still differ. Do not infer a controlled
speed advantage or a billing advantage over NVIDIA; NVIDIA account costs have
not been established.

Use GPT-6.2 Sol for the next reviewed batch after resolving the flagged editorial
items and verifying a supported SDK integration. The SDK checkout remains
unreleased, and this direct Responses adapter does not prove that the released
CLI supports these settings. Broaden validation beyond this Lanka-entry passage,
including Sanskrit shlokas, soratha, later dialogue, and other narrative sections,
before treating the model as a collection-wide choice.

No verse pages, images, audio, production configuration, definitive source, or
canonical text were changed. The original 35 published pages remain unchanged.
