# Guidance passage selection

[`_data/guidance.yml`](../../_data/guidance.yml) configures retrieval separately
from the chat and embedding models. The built Guidance page injects these settings
into the shared [selection module](../../assets/js/guidance-retrieval.mjs).

| Setting | Default | Meaning |
| --- | ---: | --- |
| `candidate_pool_size` | 20 | Consider up to twenty distinct passages after ranking all entries in the query's language. |
| `context_verse_limit` | 6 | Supply up to six passages to the chat model. |
| `min_semantic_similarity` | 0.2 | Minimum cosine similarity for semantic matches. |
| `relative_score_floor` | 0.7 | Also require at least 70% of the strongest candidate's score. |
| `collection_diversity_bonus` | 0.015 | Prefer a previously unrepresented collection only when scores are close. Set zero for pure relevance order. |
| `keyword_min_coverage` | 0.2 | Minimum fraction of distinct non-stopword query tokens matched in keyword fallback. |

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

The same selected passages are sent to chat and placed in a collapsed native
`details` section labelled “Retrieved passages” / “देखे गए पद”, with a count and
language-preserving reading links. They are passages supplied to the model, not
a claim that every passage supports every generated statement. Identifying and
validating the answer's actual citations remains separate grounding work.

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

Initial [results and limitations](../evidence/guidance-retrieval/README.md) cover
both enabled embedding models. Existing indexes and model defaults are unchanged.
The normal bounded retrieval telemetry remains unchanged; candidate scores and
public evaluation questions are recorded by this opt-in tool, not sent as visitor
telemetry. An empty match is a completed retrieval, not a provider failure.
