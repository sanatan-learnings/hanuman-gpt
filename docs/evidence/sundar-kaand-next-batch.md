# Sundar Kaand: canonical entries 46–55

Text-only continuation: nine chaupais (`chaupai-37`–`chaupai-45`) and `doha-04`,
in canonical reading order. Coverage becomes **55 of 598 entries**; 543 remain.
The selected Wikipedia transcription and canonical YAML are unchanged. These
entry IDs are project divisions, not a claim about printed chaupai numbering.

## Generation and review

SDK **0.103.0** supplied the prompt, parser and page writer. The retained
`gpt-6.2-sol` Responses profile used low reasoning, an 8192-token output cap,
`store=false` and no automatic retries. A three-entry pilot (`chaupai-37`,
`doha-04`, `chaupai-43`) preceded the remaining seven requests; cached pilot
outputs were reused. Ten requests completed successfully, reporting 17,496 input
and 13,322 output tokens (158.76 summed request-seconds). The SDK's stock Chat
Completions transport does not expose this profile: a local adapter passed its
prompt to Responses and its final text back through the SDK parser. Canonical
neighbors and explicit speaker/source-reading constraints supplemented the prompt.

Each page records SDK version, SDK-source hash and request hash. Prepared
requests, unedited parsed drafts, provider usage and the field-level edit log
remain in the local run directory `/private/tmp/sundar-next-generation`; generated
JSON reports are not website dependencies or checked-in documentation. All
translations and explanations are independently generated reading aids. Review
was an assistant editorial pass, not independent scholarly or pronunciation
certification.

Publication edits:

- Convert full-verse and word Roman fields to deterministic ISO 15919 from the
  unchanged source. Pronunciation hints remain separate from scholarly spelling;
  store these as `reading_note`, not unsupported syllable stress. The verse
  template supports these cues while preserving older emphasis notes.
- Recover six empty `meaning` fields from the generated English breakdowns that
  the SDK parser omitted: `chaupai-40`, `doha-04`, `chaupai-42`–`chaupai-45`.
- Clarify `chaupai-38`'s literal translations: Brahma and Biranchi are the same
  speaker, not two speakers. Synchronize the English compatibility translation.
- Remove attached danda punctuation from two word/phonetic labels in
  `chaupai-39`, preserving every source word and the original verse punctuation.
- Give `chaupai-42` a clearer bilingual title and replace repetitive applications
  on six pages (`chaupai-37`, `chaupai-41`–`chaupai-45`) with concise, varied,
  optional examples. None is a prescribed ritual or recitation schedule.

## Readings and narrative checks

- Lankini survives the blow, rises and speaks with folded hands. `लंका` in
  `chaupai-37` refers to the guardian. Preserve `संसका`, read contextually as
  apprehension, rather than silently replacing the selected spelling.
- `चीन्हा` is an identifying sign. Lankini reports Brahma's past words; the sign
  portends the demons' destruction, rather than reporting an already completed
  slaughter. Her gratitude in `chaupai-40` is not Hanuman Ji praising himself.
- `doha-04` compares a moment of satsang with heaven and liberation together.
  `लव` means a moment; it does not introduce Shri Ram's son Lava.
- `chaupai-41` joins remembrance and action. The poison, ocean and fire imagery
  that follows expresses devotional assurance, not empirical safety guidance.
- The selected `गरुड़` in `chaupai-43` is read as “O Garuda” in the surrounding
  narration. Do not put Garuda at Lanka's gate or replace the word with the
  alternative `गरुअ` (“heavy”). [Comparative textual notes](https://pujadeep.com/hi/library/sundarkand/part-1/)
  and a [gloss comparison](https://manaschintan.in/ramcharitmanas/sundar-kand/chaupai/doha-5-chaupai-2-%E0%A4%97%E0%A4%B0%E0%A5%81%E0%A4%A1%E0%A4%BC-%E0%A4%B8%E0%A5%81%E0%A4%AE%E0%A5%87%E0%A4%B0%E0%A5%81-%E0%A4%B0%E0%A5%87%E0%A4%A8%E0%A5%82-%E0%A4%B8%E0%A4%AE-%E0%A4%A4%E0%A4%BE%E0%A4%B9%E0%A5%80)
  were consulted for this reading, not adopted as replacement text or translations.
- Hanuman Ji takes a tiny form and begins his search. `मंदिर मंदिर` here refers
  to dwellings/palaces; the verse does not say he has already found Sita Ji.

## Publication and retrieval

Pages link from the previously final `chaupai-36` through this batch; the new
last page returns to the collection. No new images, audio or book eligibility
are implied. Both enabled embedding indexes receive ten new English and ten new
Hindi records built with the SDK document builder. Existing vectors and all
other collection payloads must remain unchanged. Model choices are recorded only
in [model decisions](../reference/model-decisions.md).

Embedding checks confirmed 55 English and 55 Hindi entries per enabled provider,
with the original 45-per-language records and other collections unchanged. The
cached HF revision `4328cf26390c98c5e3c738b4460a05b95f4911f5` reproduced two
unchanged reference vectors at cosine similarity above 0.99999.

Six focused public queries across all fourteen verse collections exercised the
production semantic selector and source verifier (without live chat/reranking):

| Query target | Language/register | OpenAI dense rank | HF dense rank |
| --- | --- | ---: | ---: |
| Enter Lanka remembering Shri Ram (`chaupai-41`) | English | 2 | 2 |
| Satsang compared with heaven/liberation (`doha-04`) | Hindi | 1 | 1 |
| Search dwelling after dwelling (`chaupai-45`) | English | 1 | 1 |
| Advice on entering Lanka (`chaupai-41`) | Hinglish | 1 | 27 — not selected |
| Brahma's sign recalled by Lankini (`chaupai-39`) | Hindi | 2 | 1 |
| Sumeru/dust and the Garuda address (`chaupai-43`) | English | 1 | 1 |

The expected passage survived selection in 6/6 OpenAI and 5/6 HF cases. This
small, explicitly targeted check is not a broad recall benchmark or evidence of
provider parity; the Hinglish miss remains a limitation. All twenty new
English/Hindi records passed independent source-identity and citation checks.
Query vectors and reports remain in `/private/tmp/sundar-next-retrieval`.

## Validation

- 77 Python tests and 148 Node tests pass, including canonical fidelity,
  word coverage, ISO 15919, navigation and unavailable-media contracts.
- Jekyll builds; export validation covers 412 published verses and 830 language
  records across fourteen collections (including six English Learn chapters).
- Four browser passes cover all ten pages in English/Hindi at 1440px and 390px:
  reading order, language display, pronunciation-cue labels, no horizontal
  overflow, hidden unavailable media, collection coverage and search results.
- Provider coverage/checksums and preservation of the selected source, canonical
  YAML and existing vector records were checked independently.
