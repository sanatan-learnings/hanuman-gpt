# Published-page embedding coverage audit — 2026-12-23

Tracks [issue #41](https://github.com/sanatan-learnings/hanuman-gpt/issues/41),
updated as part of [PR #61](https://github.com/sanatan-learnings/hanuman-gpt/pull/61).
Bedrock/Cohere is explicitly deferred at the project owner's request.

## Bug and correction

Hugging Face's checked-in manifest omitted all 44 Hanuman Bahuk pages. It could
still pass existing tests because those tests checked dimensions/model metadata
only for collections already listed. No test required every enabled, published
collection and URL to appear in both language indexes. This is a stale/incomplete
index plus a regression-check gap, not evidence that the model cannot encode a
collection.

The audit uses actual Markdown pages with `layout: verse` and a permalink,
excluding collection README files. Sankat Mochan has eight published pages,
all already indexed; the site's old README count of nine was misleading, not
an omitted ninth embedding. The root README now reflects the published count.

| Collection | Published pages | OpenAI EN / HI after update | Hugging Face EN / HI after update |
| --- | ---: | ---: | ---: |
| Hanuman Chalisa | 43 | 43 / 43 | 43 / 43 |
| Sundar Kaand | 45 | 45 / 45 | 45 / 45 |
| Bajrang Baan | 59 | 59 / 59 | 59 / 59 |
| Hanuman Bahuk | 44 | 44 / 44 | 44 / 44 |
| Sankat Mochan Hanumanashtak | 8 | 8 / 8 | 8 / 8 |
| **Total** | **199** | **199 / 199** | **199 / 199** |

- OpenAI: generated **20** vectors for the ten new Sundar Kaand pages, using
  `text-embedding-3-small`, 1,536 dimensions. API reported 16,290 input tokens.
- Hugging Face: generated **108** vectors for 44 Hanuman Bahuk pages plus ten new
  Sundar Kaand pages, using the registered
  `sentence-transformers/paraphrase-multilingual-mpnet-base-v2`, 768 dimensions.
- Existing vector entries are unchanged. Other existing collection payload files
  are byte-identical; only affected collection payloads and manifests changed.
- Both language indexes exactly cover published URLs, with no duplicates or
  stale URLs. Counts, model metadata and existing checksums were verified.
- `scripts/check-embedding-coverage.py` and regression tests now fail for a
  missing whole collection, a missing language URL, stale URLs or duplicates.
  The real-corpus test failed before the HF update and passes after it.

## Generation provenance

Documents use SDK 0.103.0's `build_document`: title, transliteration, literal
translation, interpretation, story, teaching and when-to-use. The document
hashes identify the supplied input string before any model tokenization.

Hugging Face ran locally on CPU with default, unnormalized
`SentenceTransformer.encode` output. The pinned model revision is recorded in
[its generation report](huggingface.report.json), along with dependency versions.
Its **128-token input limit** still applies; full-document construction does not
mean every later field survives tokenization/truncation. No input-policy or
model change was made to the existing vector space. Two regenerated reference
vectors, English and Hindi `sundar-kaand/chaupai-30`, have cosine similarity
approximately 1.0 to their existing stored vectors.

The hosted HF Worker probe returned HTTP 404, so it was not used for generation.
No hosted HF token was needed for the public model's local execution. No Worker
or production configuration was changed. Bedrock vectors and manifests remain
unchanged, including their existing coverage gaps; #41 stays open.

[OpenAI generation report](openai.report.json),
[HF generation report](huggingface.report.json), and
[coverage audit](coverage.json) contain counts and provenance, without secrets.
Real vectors are stored in their registered provider collection files.

## Targeted retrieval check and limits

[Eight fixed cases](retrieval-cases.json) were prepared before scoring, using
English and Hindi queries about Lanka entry, Lankini, the chhanda descriptions
and Hanuman Bahuk. Query vectors came from the matching OpenAI API or local HF
model. Evaluation invoked the **unchanged browser `findRelevantVerses` with
`k=3`**, including its collection-diversification policy, against all 199 indexed
pages per language. No chat response was generated.

| Provider | Specified target in runtime top three |
| --- | ---: |
| OpenAI | 7 / 8 |
| Hugging Face | 3 / 8 |

[Full ranked results](retrieval-results.json) also record the specified target's
raw cosine rank. Two HF targets rank second/third by raw similarity but disappear
from the runtime top three after diversification. Other misses occur before
that step, including raw ranks 56 and 122. This shows that coverage and retrieval
quality are separate issues; the input limit and ranking policy warrant further
investigation, without attributing all misses to either cause from this sample.

These are small, targeted smoke checks, not a representative benchmark or proof
that every other returned passage is irrelevant. The expected passages/collection
are specified explicitly in the fixtures. This did not test deployed Worker
availability or the complete browser/chat flow. See
[model decisions](../../reference/model-decisions.md) for the embedding choice;
Hugging Face now has complete published-page coverage but has not demonstrated
quality parity. Model/ranking improvements and Bedrock parity remain follow-up
work under #41.
