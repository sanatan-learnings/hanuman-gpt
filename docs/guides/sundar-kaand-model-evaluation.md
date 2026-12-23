# Sundar Kaand text-generation model evaluation

## Latest recommendation: GPT-6.2 Sol for a further reviewed batch

The requested [OpenAI-hosted comparison](../evidence/sundar-kaand-model-evaluation/openai-comparison/README.md)
completed all ten passages after authentication was corrected. All ten preserve
source text, populate the requested bilingual sections, and cover every source
word in both phonetic and meaning lists. Initial assistant review found that
the seven substantive failure patterns in Super VL's expanded batch were not
reproduced. Editorial issues remain, including a context reference, an uncertain
word-level grammatical claim, and an unnecessary recitation aside.

**Recommend `gpt-6.2-sol` for the next reviewed batch among the tested profiles.**
This is not approval for unattended publication or a finding about all 598
entries. The comparison used the same SDK prompt/parser via an isolated direct
Responses adapter; a supported consumer integration still needs verification.
The [report](../evidence/sundar-kaand-model-evaluation/openai-comparison/README.md)
preserves every unedited snapshot, usage, checks, and limitations. No new verse
pages were published. The earlier HTTP 401 was an authentication issue, not a
model-quality result.

The [full NVIDIA catalog review](sundar-kaand-nvidia-model-review.md) found no
documented Awadhi-specific basis to select a current candidate.

## Decision: Super VL not selected for Sundar Kaand enrichment

On 2026-12-23, following review with the project owner, record
`nvidia/nemotron-3.5-super-vl-120b-a12b` as **not selected for this workflow**.
The earlier preference based on one target was premature. Seven of the next
nine entries had substantive meaning or narrative errors, requiring too much
manual rewriting for the scalable text-generation goal. All nine needed
editorial work. Do not use this profile for further coverage generation unless
an explicit reevaluation is requested.

This finding applies to the tested model/profile, SDK prompt, and Sundar Kaand
enrichment task. It is not a universal judgment about the model's Hindi ability.
Evaluate replacements by translation accuracy, source grounding, speaker and
chronology fidelity, transliteration, and editing effort per accepted entry,
alongside measured usage and verified account pricing.

### Evidence from the expanded pilot

The remaining nine entries (canonical positions 37–45) were generated with the
same controlled Super VL profile. **9/9 requests completed**, all source text was
preserved, and all requested bilingual sections were populated. Initial review
found substantive translation or narrative errors in **seven** entries and
editorial issues in the other two. Successful generation does not make these
publication-ready.

The one-target preference recorded below was provisional. The expanded sample
does **not** support scaling this profile to unattended collection-wide
generation. See the [nine-entry report, preserved outputs, and checks](../evidence/sundar-kaand-model-evaluation/super-vl-batch/README.md).
These drafts remain outside `_verses`; no content was published. SDK PR #158
still needs release for a supported consumer workflow, independently of the
model-content corrections.

## Next proposed candidate: GLM-5.3-Flash

The subsequent [full NVIDIA catalog/language review](sundar-kaand-nvidia-model-review.md)
qualifies this proposal: no current candidate has established Awadhi accuracy.
It proposes a small Gemma 3 12B / GLM comparison, not a language-qualified
selection, and records the status of NVIDIA's OpenAI gpt-oss endpoints.

As of 2026-12-23, recommend **testing**, not selecting,
`z-ai/glm-5.3-flash` next through the existing NVIDIA OpenAI-compatible endpoint.
A read-only authenticated `GET /v1/models` returned HTTP 200 and included this
exact ID. No GLM generation request has been made and no consumer configuration
has been changed. Catalog presence does not establish successful inference.

Rationale: a different model family from the rejected candidates, an active
NVIDIA endpoint, and a model designed for cost-sensitive serving with reasoning
support. These are reasons to evaluate it, not evidence of Sundar Kaand quality
or a verified price advantage on this account. NVIDIA's model card does not
establish Hindi/Awadhi translation accuracy; that remains unproven here.

- [NVIDIA Build page and request examples](https://build.nvidia.com/z-ai/glm-5-3-flash).
- [NVIDIA model card](https://build.nvidia.com/z-ai/glm-5-3-flash/modelcard).
  It documents 320B total / 18B active parameters and reasoning controls.
- The current Build pages for
  [Llama 3.3 70B](https://build.nvidia.com/meta/llama-3_3-70b-instruct) and
  [Mistral Medium 3.5](https://build.nvidia.com/mistralai/mistral-medium-3.5-128b)
  mark their free endpoints deprecated; neither appeared in the live catalog
  checked for this account. Do not choose one based solely on an old listing.

Start with three known failing cases: `doha-03` (entry versus destruction),
`chaupai-35` (Lankini as speaker), and `chhanda-03` (guarding, agents, and Rama's
arrows). Use the same source/context prompt and output budget, validate the
model-specific request controls, and record any differences in reasoning mode.
Do not put the expected answers into the generation prompt. Check all requested
fields and editing effort, not just the three highlighted errors. If the screen
passes, evaluate the full ten-entry set before making a selection. Keep
structural checks separate from linguistic review and record token usage;
verify account pricing before projecting collection-wide cost.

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

Qwen candidate outputs and execution logs remain in local temporary evaluation
storage outside Git. No API keys, provider reasoning traces, or credentials are
included in this report.

## SDK defects tracked separately

The evaluation also exposed software defects: keyword-based heading detection
could misfile language content, and Markdown divider lines could overwrite
transliteration or leak into Hindi fields. Those are SDK parser failures,
addressed by regression tests in PR #158, and are not sufficient evidence by
themselves to judge a model's linguistic quality. The model rejection above
rests on the separate translation, grounding, and language findings.

## Decision: Lightning not selected for offline verse enrichment

The completed `nvidia/nemotron-3.5-lightning-30b-a3b` attempt on the same
`chaupai-31` target did not meet the Sundar Kaand enrichment requirements. Its
draft was rejected rather than repaired and published. This decision concerns
this offline content workflow; the app's chat evaluation is documented
[separately](lightning-initial-results.md).

### Setup and evidence limits

- NVIDIA Build endpoint; released SDK **0.103.0**.
- The target canonical Devanagari was preserved exactly.
- The SDK used temperature 0.3, without an explicit output-token cap or reasoning
  setting for this run. Canonical neighboring context had not yet been added.
- The completed CLI operation took approximately **254 seconds**. Provider token
  usage and billed cost were not captured. This duration is not a controlled
  speed comparison against the later capped, grounded Super VL request.
- The preserved [Lightning snapshot](../evidence/sundar-kaand-model-evaluation/lightning.generated.json)
  is the SDK-parsed page, not the raw API answer. Formatting/field-assignment
  defects must therefore be distinguished from model-content defects.

| Requirement | Lightning output observed | Why it fails this workflow |
| --- | --- | --- |
| Literal phrase meaning | Rendered `कहि न जाइ` as “saying not to go” | Here it means that the description cannot be expressed; the draft changes the meaning |
| Awadhi vocabulary | Glossed `बिसेषी` as “without/except”; Hindi literal text ended with `बिना` | This is not the meaning of the supplied word, which conveys the special/extraordinary character of the fort |
| Narrative sequence | Said Hanuman had already entered the city at night before climbing the mountain | The canonical sequence places the city-entry passage later, at position 42 (`chaupai-33`) |
| Source-faithful word entries | Used `देखि` where the target has `देखी` | The generated word list changes the supplied spelling; the phonetic list consequently lacks the target word देखी |
| Transliteration | Began with `gira` for गिरि and used `dekhi` for देखी | Vowels and source-word fidelity need correction |
| Word-level coverage | 12 meaning entries but one substituted source word; 11 phonetic entries, missing देखी | Entry count alone does not establish complete source-word coverage |

The parsed `story.en` was empty and `story.hi` contained both English and Hindi.
That field-mixing observation is logged as an **SDK parsing/format-handling
problem**, addressed in SDK PR #158; it is not counted as an independent reason
to reject Lightning's language ability. The substantive meaning, vocabulary,
chronology, and source-spelling errors above are sufficient to reject this
specific draft.

**Decision:** do not select Lightning for the Sundar Kaand text-generation batch
on the strength of this attempt. A future, explicitly requested reevaluation
would need the fixed parser, controlled settings, canonical context, and the
same content checks. This is a workflow-specific finding from one target,
not a universal ranking of the model.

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

The raw API output remains outside Git. Sanitized SDK-page snapshots are now
preserved in the [evaluation evidence folder](../evidence/sundar-kaand-model-evaluation/README.md).
A separate assistant-edited draft fixes the localized issues and also makes
pronoun/wording corrections and a Hindi-paragraph rewrite, removes unavailable
media references, and retains canonical source-line provenance. Its canonical equality, bilingual-field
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


## Exact Super VL editorial changes

The earlier brief summary understated the scope: the assistant-edited draft has
**nine text-field changes**, plus **four media/provenance changes**. In addition
to removing `fortificaciones` and correcting IAST, the edits adjust the gloss for
तेहिं, polish both literal translations, and rewrite the Hindi context paragraph.
The English story, both interpretive explanations, and all practical applications
were retained. Canonical Devanagari is unchanged.

- [Readable before/after comparison, with reasons for every edit](../evidence/sundar-kaand-model-evaluation/super-vl-editorial-changes.md).
- [Complete unified JSON diff](../evidence/sundar-kaand-model-evaluation/super-vl-editorial.diff).
- [Generated Super VL snapshot](../evidence/sundar-kaand-model-evaluation/super-vl.generated.json).
- [Assistant-edited Super VL snapshot](../evidence/sundar-kaand-model-evaluation/super-vl.reviewed.json).

Lightning was not edited into a replacement page; its rejected snapshot is
provided to show the failures. The applied before/after comparison is for Super VL.
