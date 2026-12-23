# Sundar Kaand text-generation model evaluation

## Decision: Qwen rejected for the current pilot

On 2026-12-23, the project owner requested that we stop using
`qwen/qwen4-35b-a3b` for Sundar Kaand enrichment because the observed outputs did
not meet the project's language, factual-grounding, and transliteration needs.
Do not use it for the remaining batch or bulk generation without a new explicit
reevaluation decision. This is a decision about this model and workflow, not a
claim about every Qwen model or every Hindi task.

No generated pilot page was committed or published. The 35 existing verse pages
and the definitive source remain unchanged.

## Evaluation scope and evidence

- Provider: NVIDIA Build's OpenAI-compatible endpoint,
  `https://integrate.api.nvidia.com/v1`.
- Target: canonical sequence position 36, `chaupai-31`:
  `गिरि पर चढि लंका तेहिं देखी। कहि न जाइ अति दुर्ग बिसेषी॥`
- Source: `data/verses/sundar-kaand.yml`, parsed from the project's definitive
  Wikipedia snapshot.
- Two completed controlled attempts used an 8,192-token limit and
  `chat_template_kwargs.enable_thinking=false`. They took about 101s and 99s.
- The second attempt included up to two canonical neighboring entries per side
  and an instruction to restrict factual narrative to the supplied passages.
- Evaluation used an isolated temporary project and the SDK checkout leading
  to [SDK PR #158](https://github.com/sanatan-learnings/sanatan-verse-sdk/pull/158).
  It did not install an unreleased SDK into the consumer environment.
- Earlier requests without these controls exceeded local execution limits;
  those cancellations are not completed-response latency measurements.

| Requirement | Observed Qwen output | Verdict |
| --- | --- | --- |
| Canonical Devanagari | Copied exactly from the canonical entry | Passed |
| Literal meaning | Controlled attempts captured that the fortress could not be described | Improved, insufficient by itself |
| Source-grounded narrative | First attempt introduced an unsupported named mountain and Kubera's celestial lamp | Failed |
| Contextual fidelity after grounding | Still interpreted surrounding text about sides/surroundings as four gates | Failed |
| Natural Hindi | Included the unrelated word `mereka` in one attempt and the English word `realm` in another Hindi explanation | Failed |
| Transliteration | One attempt rendered the target word चढि with an incorrect initial consonant | Failed |
| Batch readiness | Only one target was evaluated, with multiple substantive errors | Rejected |

Raw candidate outputs and execution logs remain in local temporary evaluation
storage outside Git. No API keys, provider reasoning traces, or credentials are
included in this report.

## SDK defects tracked separately

The evaluation also exposed software defects: keyword-based heading detection
could misfile language content, and Markdown divider lines could overwrite
transliteration or leak into Hindi fields. Those are SDK parser failures,
addressed by regression tests in PR #158, and are not sufficient evidence by
themselves to judge a model's linguistic quality. The model rejection above
rests on the separate translation, grounding, and language findings.

## Replacement selection

No replacement has been approved for bulk generation. Ultra is not being run
because the project owner raised its cost. Review lower-cost candidates with
documented Hindi support, verify endpoint availability and applicable account
pricing, and evaluate the same canonical target before expanding to the
10-entry pilot.

A successful API call or a model's advertised Hindi support is not a Sundar
Kaand quality pass: the source includes Awadhi, and transliteration, word
meanings, factual context, and interpretations need independent review.


## Super VL controlled test — 2026-12-23

- Requested model: `nvidia/nemotron-3.5-super-vl-120b-a12b`.
- Returned serving alias: `private/nvidia/nemotron-3.5-super-120b-a12b`.
- Same endpoint and canonical target (`chaupai-31`, position 36), with the
  SDK PR #158 checkout at `748898e` and canonical neighboring context.
- Verified outgoing settings: `max_tokens=8192`, `temperature=0.3`,
  `stream=false`, `reasoning_effort=none`.
- Evaluation harness: 180-second request timeout, no automatic retries.
- Completed generation elapsed time: **23.94 seconds**.
- Usage reported by the provider: **1,177 input tokens, 1,494 output tokens**,
  including **zero reasoning tokens**.
- Actual dollar cost has not been established from the account's billing rates.

The first harness attempt loaded the installed SDK instead of the checkout; it
was stopped and its output was not accepted. The completed run asserted both
the imported source path and outgoing controls before the API request. The
23.94-second measurement excludes that aborted attempt and is not a total
billing or end-to-end experimentation cost measurement.

| Requirement | Raw Super VL result | Review |
| --- | --- | --- |
| Canonical source text | Exact match | Passed |
| Literal meaning | Correctly explained the fortress as beyond description | Usable draft; edited pronoun/wording for clarity |
| Narrative grounding | Stayed with the mountain viewpoint and Lanka's fortifications; no invented named mountain, lamp, or four gates observed | Substantially better on this target |
| Bilingual fields | English and Hindi remained separate and all requested bilingual fields were populated | Passed structural checks |
| Natural Hindi | One Spanish word, `fortificaciones`, appeared in the Hindi story | Required correction |
| IAST/source fidelity | Used `dekhi` for देखी and Sanskritized बिसेषी as `viśeśī` | Corrected to `dekhī` and `biseṣī` |
| Word-level coverage | 12 phonetic entries and 12 word meanings, covering every target word | Passed coverage check; gloss for तेहिं edited to reflect the agent pronoun |

The raw output is preserved outside Git. A separate assistant-edited draft fixes
these localized issues, removes unavailable media references, and retains
canonical source-line provenance. Its canonical equality, bilingual-field
presence, and complete source-word coverage were checked. Neither draft is
published or committed as a verse page.

**Decision:** Super VL is the preferred candidate for a small, reviewed pilot,
not approved for unattended bulk publication. It performed better on this one
verse, but this is not evidence of collection-wide quality or lower billed cost.
The prompt, response length, SDK fixes, and server conditions differ across
attempts, so elapsed times are observations rather than a reliable speed
benchmark. Release the SDK fixes before consumer generation, and review the
remaining verse types before selecting a bulk workflow. Qwen remains rejected
for this pilot; no further Qwen requests were made.
