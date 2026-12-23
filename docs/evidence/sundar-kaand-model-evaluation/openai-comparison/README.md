# OpenAI-hosted comparison: prepared, blocked on authentication

Requested on 2026-12-23: compare the same ten Sundar Kaand entries using an
OpenAI-hosted model before making a model recommendation.

**Status:** the configured `OPENAI_API_KEY` returned **HTTP 401** on a read-only
`GET https://api.openai.com/v1/models`. No OpenAI generation requests were made.
This is an authentication blocker, not a model-quality result. Replace the
local key and verify model access before proceeding. No key or response body is
recorded here.

## Prepared comparison

- Proposed first baseline: `gpt-6.2-sol`, subject to account access. OpenAI's
  [model page](https://developers.openai.com/api/docs/models/gpt-6.2-sol)
  positions it as a price/performance option and currently lists standard text
  prices of $2/input and $10/output per million tokens. No account-specific
  billing rate has been verified.
- Canonical sequence positions 36–45, exactly the ten targets in the Super VL
  pilot: six chaupais, three chhanda stanzas, and one doha.
- Same system/user prompts and canonical neighbors from isolated SDK PR #158
  checkout `748898e7b7bab3b48c16d0b94cdec215ae08cdca`.
- All ten prompt captures were prepared offline and checked for target text,
  neighboring context, and request SHA-256. See [the plan](plan.json).
- OpenAI Responses API; `reasoning.effort=low`, `max_output_tokens=8192`,
  `stream=false`, `store=false`, temperature omitted. Serial requests,
  180-second request timeout, no automatic retries. Stop on the first failed,
  incomplete, or empty response.
- The model rejects reasoning effort `none`, so these controls intentionally
  differ from the earlier Super VL run. The output cap includes reasoning;
  check completion status before accepting an answer. Do not interpret duration
  differences as a controlled provider/model benchmark.
- Use the unchanged SDK parser on final answer text. Preserve generated output
  separately from any editorial corrections; store usage metadata without
  provider reasoning traces. No images, audio, site pages, or production
  configuration changes.

The local harness is `/private/tmp/run-openai-sundar-pilot.py`; its offline
requests are under the directory recorded in
`/private/tmp/sundar-openai-comparison-root.txt`. Neither the harness preparation
nor this plan is evidence that the account can invoke the proposed model.

## Review and recommendation criteria

Compare canonical equality, all requested bilingual fields, source-word
coverage, source-faithful IAST, Awadhi meanings, speaker attribution, chronology,
and narrative grounding. Recheck the existing failures, including `उतंग`,
`पइसार`, Lankini's speech, and `रघुबीर सर तीरथ`. Keep these expected outcomes out
of the generation prompt. Record editing effort alongside token usage and
provider pricing. A structural pass alone is insufficient.

Do not select OpenAI or a NVIDIA candidate until completed outputs have been
reviewed. No comparative quality finding is available yet.
