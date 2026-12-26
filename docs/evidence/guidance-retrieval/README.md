# Initial Guidance retrieval comparison

Evaluated on 2026-12-25 against 220 English and 220 Hindi indexed passages.
Both reports cover the same ten public fixture questions in semantic and keyword
mode. No visitor conversations or chat answers are included.

- [OpenAI results](openai.json): ten query vectors generated in one real
  `text-embedding-3-small` API request, with the same dimensions as the current index.
- [Hugging Face results](huggingface.json): ten query vectors generated locally
  with the cached `paraphrase-multilingual-mpnet-base-v2` model and the existing
  128-token limit and normalization settings. This does not test its hosted endpoint.

Each report records corpus hashes, configuration, old three-slot results, the
old rotation expanded to six, new selected passages and the top twenty candidates.
Candidate IDs and scores make omissions inspectable. Example relevance labels are
assistant-selected and incomplete; they are not a scholarly or statistical quality
certification. The reports omit raw embedding vectors and credentials.

## Findings

- The default OpenAI English fear query reproduces the screenshot's original
  three collections. Six-passages selection adds Stuti verse 4, Kavacham verse 4
  and another Bajrang Baan passage. The strongest Chalisa match ranks twelfth
  at approximately 0.268, so it still falls outside the selected six. No Chalisa
  slot is forced into the answer.
- Hugging Face's English fear selection expands to six and includes Chalisa
  chaupai 22, ranked fifth. Scores and rankings differ across embedding models.
- Multiple passages from the same collection are retained when they score
  strongly. For example, the default OpenAI English learning query returns three
  passages, including two from the Chalisa, instead of filling six with weaker text.
- Score floors reject the English unrelated control for both models and the Hindi
  unrelated control for Hugging Face. OpenAI's Hindi unrelated query still returns
  matches: its strongest score is about 0.268. A single cutoff does not reliably
  detect every out-of-scope question across models and languages.
- Hindi topical ranking and some service questions remain weak against the
  example labels. Keyword fallback can return few or no matches for paraphrases;
  zero-match defaults are removed rather than presented as relevant evidence.

This change fixes the three-slot restriction and hard collection rotation. It
does not establish grounded answer quality or solve the remaining ranking/content
issues. A dedicated reranker, broader relevance labels and model/language-specific
threshold evaluation remain follow-up work. See [configuration and rerun instructions](../../guides/guidance-retrieval.md).

These are dense-selection results from the first implementation stage. The
subsequent [reranking and citation-contract checks](../guidance-grounding/README.md)
address the English fear omission and unrelated Hindi control without a collection quota.
