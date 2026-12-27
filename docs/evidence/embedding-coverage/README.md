# Published-page embedding audit, December 23, 2026

Historical findings for [#41](https://github.com/sanatan-learnings/hanuman-gpt/issues/41),
updated in [PR #61](https://github.com/sanatan-learnings/hanuman-gpt/pull/61).
Counts below describe that audit, not the current collection inventory.

## Coverage correction

Hugging Face's manifest omitted all 44 published Hanuman Bahuk pages. Earlier
tests checked listed collections but did not require every published URL.
The update brought OpenAI and Hugging Face to 199 English and 199 Hindi entries:
43 Chalisa, 45 Sundar Kaand, 59 Bajrang Baan, 44 Bahuk and eight Sankat Mochan.

OpenAI generated 20 vectors for ten new bilingual Sundar Kaand pages. Hugging
Face generated 108 for those pages and Bahuk. Existing entries were preserved;
counts, dimensions, model metadata, URLs and manifest checksums were verified.
Bedrock was not updated in this audit.

## Retrieval observations

Eight targeted English/Hindi questions exercised the old three-result retrieval
policy. The specified target appeared in the top three for OpenAI in seven cases
and Hugging Face in three. Some HF misses came from collection diversification;
others already ranked poorly before selection. These are small historical smoke
checks, not proof of quality parity or current retrieval performance.

HF vectors were generated locally using the SDK document builder and the model's
128-token input limit. A hosted Worker probe returned HTTP 404. Complete index
coverage does not establish that all document fields survived truncation or that
the hosted service works.

## Current verification

`scripts/check-embedding-coverage.py` and its regression tests compare indexes
with published verse pages, rejecting omitted collections, missing/stale URLs,
duplicates and invalid metadata. Run the [embedding validation procedure](../../guides/embedding-provider-switching.md#published-page-coverage-checks)
for current results. Actual vectors remain under `data/embeddings/`.

Generated reports and the unused sample dataset are kept outside the repository.
Model choices and outstanding validation requirements belong in
[model decisions](../../reference/model-decisions.md).
