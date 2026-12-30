# Guidance passage selection

[`_data/guidance.yml`](../../_data/guidance.yml) configures retrieval separately
from the chat and embedding models. The built Guidance page injects these settings
into the shared [selection module](../../assets/js/guidance-retrieval.mjs).

| Setting | Default | Meaning |
| --- | ---: | --- |
| `candidate_pool_size` | 20 | Consider up to twenty distinct passages after ranking all entries in the query's language. |
| `context_verse_limit` | 6 | Maximum passages selected by the reranker for answer generation. |
| `min_semantic_similarity` | 0.2 | Minimum cosine similarity for semantic matches. |
| `relative_score_floor` | 0.7 | Dense-only selection requires 70% of the strongest score; the reranker sees all candidates above the absolute floor. |
| `collection_diversity_bonus` | 0.015 | Prefer a previously unrepresented collection only when scores are close. Set zero for pure relevance order. |
| `keyword_min_coverage` | 0.2 | Minimum fraction of distinct non-stopword query tokens matched in keyword fallback. |
| `rerank_enabled` | `true` | Use the selected chat model to rank candidate translations before answering. |
| `developer_diagnostics` | `false` | Expose passage IDs and scores locally for debugging. |

These are adjustable heuristics, not calibrated relevance probabilities. Limits
are bounded to 100 candidates and 12 context passages. Invalid configuration
values recover to defaults; context never exceeds the candidate pool.
Score floors and coverage fractions accept values from zero to one; the diversity
bonus is bounded between zero and 0.05.

## Selection and display

Semantic search scores every indexed verse in the detected language. The selector
removes duplicate URLs and repeated source text, ignoring printed numbers and
punctuation, then takes the candidate pool and applies score floors. It selects
primarily by relevance, with a small bonus for another collection. There are no
reserved collection slots: multiple strong Chalisa matches can all be selected.
The selected context is presented in original relevance order.

If query embeddings fail for an enabled provider with fallback support, keyword
search tokenizes English/Hindi words, removes common question words, and keeps
positive qualifying matches. It does not fill an empty result with default verses.
When selection is empty, Guidance explains that no sufficiently relevant passages
were found and skips chat generation for that turn.

With reranking enabled, all twenty candidates above the absolute similarity floor
are eligible, including candidates below the dense-only relative floor. The
currently selected chat model reads their published translations and returns up
to six canonical IDs in relevance order, or none. This adds one chat request per
nonempty turn. There is no automatic model switch, retry or collection quota.
Setting `rerank_enabled: false` uses the dense-only selection described above.

For subsequent turns, the preceding answer's cited IDs are also candidates,
deduplicated with standalone matches within the configured pool limit. They are
verified against published records in the current query language. This lets a
follow-up such as “Why?” work even when keyword search has no matches. The
reranker receives the last two user/assistant pairs, with citation order and
practices intact, only to resolve conversational references. Earlier assistant
claims are not evidence, and an unrelated new question may still select no sources.
Clearing the conversation removes this context.

Before either model step, the browser verifies source identity, collection,
language and route against the existing `/content/v1/` verse records. It takes
quotations from their published `literal_translation`, not model output or stale
indexed summaries. Failed records are omitted; if none can be verified, no answer
is generated. Successful records are cached for the page session.

The answer model returns a strict JSON object with `source_ids`, `reflection`,
`practices` and `uncertainty`. IDs must be a unique subset of the supplied passages.
Invalid selection stops generation; an invalid answer shows a neutral inability
to connect the answer to sources. Raw invalid model text is never rendered.
Prose cannot contain canonical IDs or numbered references in any supported meter,
including English/Hindi “entry” labels; citations remain application-owned.

Readers see Guidance, optional practical suggestions, and **one visible Sources
section containing only cited passages**. Each card links to the verse in the
current language and quotes its published translation verbatim. There is no
second model-written reference list or collapsed list of every candidate.
Canonical IDs, printed references and retrieval order are distinct: Kavacham
`shloka-04` cannot become “Verse 5” because it was fifth in search results. Where
printed numbering is unavailable outside the Chalisa, labels explicitly say
“entry” rather than claiming a printed verse number.

Guidance answers the person's concern through Hanuman ji's example and the
devotional teachings supported by the passages. It connects a lesson to daily
life rather than merely summarizing quotations. Suggested steps are applications,
not invented words or commands from Hanuman ji. Narrative actions and devotees'
prayers remain distinct. Reranking considers complementary lessons without a
preferred citation count or a quota for a collection; it cannot recover useful
passages missing from the candidate pool.
The JSON field remains named `reflection` for compatibility; the reader sees
“Guidance” / “मार्गदर्शन”. For a question such as “How do I overcome fear?”, review
whether the answer addresses the reader, connects an actual lesson to a small
optional action, and avoids both a quotation-by-quotation summary and generic
exercises unrelated to the passages. A protection prayer cannot establish that
Hanuman ji himself felt afraid or explain his motives. These are editorial
acceptance criteria, not guarantees enforced by JSON validation.

JSON validation establishes source identity and quotation fidelity, not semantic
entailment. Prompt rules and guards against a few known unsupported fear claims
reduce failures but cannot prove that every reflection or suggestion follows
from a passage. Published translations also retain their existing editorial
limitations. Human review remains necessary.

## Developer diagnostics

Only when `developer_diagnostics: true`, inspect
`window.hanumanGuidanceDiagnostics` in the local browser console. It contains
candidate IDs/scores, dense selections, reranked IDs, cited IDs and source-loading
failures, plus prior-context IDs without invented scores. It contains no question
or answer text and is not sent as telemetry.
Leave this disabled for normal publication. Diagnostics are separate from the
reader's Sources section. Existing bounded operational telemetry remains in use;
the retrieval duration now includes source verification and reranking.

## Compare before and after

The [public fixture](../../tests/fixtures/guidance-retrieval.json) covers fear,
learning, confidence and service in English/Hindi, plus unrelated controls.
The evaluator records the old three-slot rotation, the same rotation with six
slots, the new selection, candidate scores and selection floors. Its example
relevance labels are non-exhaustive review aids, not a complete precision/recall
benchmark. Legacy keyword scores are raw substring counts; new keyword scores
are token-coverage fractions and should not be compared numerically with them.

Build first, then use a local development Worker with its existing embedding key:

```bash
bundle exec jekyll build
node scripts/evaluate-guidance-retrieval.mjs --site _site --provider openai \
  --worker-url http://127.0.0.1:8787 --output /private/tmp/guidance-openai.json
```

Use `--provider huggingface` with a Worker configured for that provider. This
explicit mode makes ten embedding requests for public fixture questions and no
chat requests. It does not use the browser's saved provider preference. Existing
output files are not overwritten, and raw upstream error bodies are not saved.

For an offline comparison, replace `--worker-url` with `--query-vectors FILE`.
That JSON must contain `provider`, `model`, `fixture_sha256`, and `queries` entries
with each fixture `id` and its matching `embedding`. The evaluator validates IDs,
fixture hash, dimensions, index metadata and available checksums before selection.
Do not substitute vectors from a different model or change fixture questions
without regenerating their vectors.

Initial [results and limitations](../evidence/guidance-grounding.md#retrieval-findings) cover
both enabled embedding models. Existing indexes and model defaults are unchanged.
The normal bounded retrieval telemetry remains unchanged; candidate scores and
public evaluation questions are recorded by this opt-in tool, not sent as visitor
telemetry. An empty match is a completed retrieval, not a provider failure.

## Check reranking and answer contracts

Build the current site, load the existing API key into your shell environment,
and explicitly opt into a public-fixture live check:

```bash
node scripts/evaluate-guidance-grounding.mjs --site _site \
  --candidates /private/tmp/guidance-openai.json \
  --case fear-en --output /private/tmp/guidance-grounding.json
```

The provider/model default comes from `_data/chat.yml`. Optional `--provider`
and `--model` select registered alternatives. The default cases are
English/Hindi fear, English learning and an unrelated Hindi question. Each case
makes one reranking request and, only for a nonempty selection, one answer request.
The required `--candidates` report comes from the retrieval command above and
must match the public fixture hash. There is no checked-in report dependency.
The tool records usage, timings,
validated answers and quoted published sources, never secrets or invalid raw
model output. Keep generated reports outside the repository. Output files are
exclusive and calls are not retried automatically.

[Live results and limitations](../evidence/guidance-grounding.md) distinguish
contract checks, provider failures and editorial observations. No model defaults
or embedding indexes change as part of this work.


## Check answer quality and follow-ups

Use the same evaluator with controlled, published source pools:

```bash
node scripts/evaluate-guidance-grounding.mjs --quality --site _site \
  --output /private/tmp/guidance-quality.json
```

The [quality fixture](../../tests/fixtures/guidance-quality.json) contains ten
public scenarios and thirteen turns: English/Hindi/Hinglish fear, confidence,
service, the Hanuman–Bhima encounter and follow-ups, protection guarantees,
unrelated questions and missing evidence. `--case fear-hinglish --repeat 2`
repeats a selected case (maximum three runs); history resets between cases/runs.
Each turn revalidates published records in its current language. Empty evidence
skips inference. This controlled pilot isolates answer quality from retrieval
recall; use the retrieval benchmark separately to test which passages are found.

The report saves verified evidence, accepted answers, expected outcomes, length,
script checks, timings and prompt hashes. Review every claim and suggestion
against the saved evidence using the fixture rubric. A `contract_pass` establishes
neither faithful interpretation nor natural language. Invalid output is omitted,
not silently retried; authentication/rate-limit failures stop the pilot. Keep
reports outside the repository; output files cannot be overwritten.
