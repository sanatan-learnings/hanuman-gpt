# Guidance source-contract checks

Live checks on 2026-12-25 (UTC reports cross into December 26), using public
questions, the existing OpenAI dense candidate report and published verse exports.
These are small contract checks, not a model-quality benchmark.

| Evidence | Result |
| --- | --- |
| [Lightning English fear](lightning-english.json) | Ranked Chalisa chaupai 22 first; the answer cited it and Sundar Kaand entry 29. |
| [Lightning initial additional cases](lightning-initial-additional.json) | English learning passed; unrelated Hindi returned no sources; Hindi fear failed selection validation. Raw invalid output was not retained, so its exact failure category is unknown. |
| [Lightning Hindi retest](lightning-hindi.json) | After adding an explicit canonical-ID allowlist to the ranking prompt, Hindi fear passed the source contract. It selected Sundar Kaand and Bajrang Baan; no Chalisa slot was forced. |
| [OpenAI recovery, English fear](openai-english.json) | Passed the source contract with the final allowlist prompt and included Chalisa chaupai 22. |
| [Ultra availability check](ultra-unavailable.json) | Configured endpoint returned HTTP 404 during ranking. No answer generated; compatibility is unverified. The saved stage says pending because it predates the evaluator's failure-status fix. |

Each valid response cites only supplied canonical IDs. Source labels and exact
quotations come from published records; generated prose cannot replace them.
The app shows only cited passages in one visible Sources section. No credentials,
private conversations or invalid raw model responses are saved here.

Lightning's successful fear ranking took about one second; answer generation
added approximately three to four seconds. OpenAI's two calls together took about
three seconds. These are individual observations, not latency guarantees. Every
nonempty supported turn now normally makes two chat calls instead of one.

Editorial limits remain. The Hindi retest includes devotional suggestions not
established by its two source translations, and the reflection adopts a first
person devotional voice. Passing JSON/ID validation does not establish semantic
entailment or publication-quality advice. Prompt rules and known-claim guards
cannot replace broader human review. The earlier Hindi failure is retained rather
than erased by a successful retest. Existing translation errors also remain a
separate content-review concern.

Local browser checks used real indexes, cached real query vectors and published
exports with mocked inference: desktop English, mobile Hindi, invalid selection,
invalid answer and empty retrieval. They confirmed one visible Sources section,
only cited cards, exact quotations, language-preserving links, disabled developer
diagnostics and no horizontal overflow. They do not establish live answer quality.

See the [guide](../../guides/guidance-retrieval.md) for configuration and reruns.

The review revision adds offline English/Hindi follow-up regressions and broader
reference validation. These live reports retain their original prompt hashes;
they do not evaluate the revised conversational prompt or establish live
follow-up quality. No additional provider calls were made for that revision.

## Reader-focused guidance pilot, December 26

The subsequent prompt revision asks for a direct, compassionate answer inspired
by Hanuman ji's example, followed by optional applications and verified sources.
The UI calls it Guidance; the JSON field remains `reflection`.

- [Lightning final check](guidance-style-lightning.json): English passed the
  source contract but invented a habit of examining experiences to steady the
  mind. Hindi failed JSON parsing. **This is not an editorial quality pass.**
- [OpenAI recovery check](guidance-style-openai.json): English and Hindi passed
  the source contract and offered practical steps connected to moving forward
  and devotional trust. This is a small qualitative check, not broad approval;
  the English answer exceeded the requested 150-word limit and applications
  remain generated suggestions, not instructions quoted from scripture.
- [Intermediate attempts](guidance-style-iterations.json) retain validation
  failures, output-limit failures and prompt hashes rather than selecting only
  successful runs. Some valid outputs still summarized prayers or invented
  motives. A lower-temperature Lightning experiment also failed the answer
  schema and was reverted. Invalid raw output was never retained.

The default remains Lightning with its original settings. OpenAI is still a
manual recovery choice; no automatic provider fallback was introduced. The
default-model quality criterion remains unmet, so the PR is held as draft.

[Ultra availability follow-up, December 26](ultra-availability.json): the public
model list still advertised Ultra, inference returned HTTP 404, and the owner's
signed-in playground reported unavailability due to high demand. This remains an
availability blocker; it provides no new answer-quality result.
