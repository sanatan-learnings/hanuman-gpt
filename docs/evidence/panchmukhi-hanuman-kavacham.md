# Panchmukhi Hanuman Kavacham: text publication

Issue #108 publishes the owner-selected **21 main numbered verses** from the
[Sanskrit Documents reference](https://sanskritdocuments.org/doc_hanumaana/panchamukha.html).
The complete Sanskrit snapshot is retained in `data/sources/`; the separate
28-verse dialogue, seven ritual/mantra sections, invocations and colophon remain
Sanskrit reference material on the collection landing page. They are not additional
translated verse pages or Guidance documents.

The source parser preserves every nonempty body line exactly once, including
printed numbers, blank lines within verses, indentation, joiners and unusual
readings. It rejects truncated numbered verses, missing ritual boundaries,
renumbering and malformed metadata before writing output. IDs `shloka-01` through
`shloka-21` follow the main sequence; the dialogue's restarted numbering remains
separate. No complete-verse duplicates were found against the existing Kavacham
and Stuti after ignoring spacing, punctuation, printed numbers and joiner controls.

## Generation and review

Follow the central [model decisions](../reference/model-decisions.md). The
existing SDK prompt/parser and documented Responses profile were reused with low
reasoning effort, an 8,192-token output cap, no automatic retries and no media
requests. Drafts 3, 14 and 17 were inspected before the remaining 18 requests.
The [provenance record](panchmukhi-hanuman-kavacham.json) retains unmodified parsed
drafts, request hashes, token usage and every published field edit in one file.
Review is by an assistant, not independent scholarly certification.

Review preserves the five faces/directions, the sentence continuing across 7–8,
all five source lines under number 12 and the uncertain ritual wording of 14.
The context identifies the unnumbered passages between 14 and 15. Verses 15–21
retain their stated devotional fruits while distinguishing practical reflection
from promises of health, prosperity or control. No Ahiravana episode or historical
composition story is supplied. Roman text is deterministically ISO 15919, omitting
nonphonetic joiner controls; Sanskrit is unchanged.

## Publication and retrieval

The collection is text-only: no audio/image controls, theme assets or book-cover
selection are added. The homepage, Library, public exports, reading inventory and
collection filters discover it through the shared registry. Alternate names,
including “Panchmukhi Kavach Stotra,” are searchable.

Each enabled embedding provider receives 21 English and 21 Hindi documents from
the reviewed pages. Existing payloads remain unchanged. Hugging Face uses the
same model revision, 128-token limit and unnormalized encoding as its existing
index; two unchanged reference documents have cosine similarity above 0.99999.
The provenance record retains input hashes and manifest metadata. Coverage and
compatibility checks are not a claim of retrieval or answer-quality parity.
Bedrock remains deferred and unchanged.

A four-question targeted retrieval smoke check used the runtime configuration and
all nine collections, without chat generation or cross-encoder reranking:

| Query topic | Language | Target | OpenAI candidate rank | HF candidate rank |
| --- | --- | --- | ---: | ---: |
| Eastern monkey face and solar radiance | English | 3 | 1 | 1 |
| Southern Narasimha face and fear | Hindi | 4 | 1 | 1 |
| Upward horse face | English | 7 | 2 | 1 |
| Stated fruits of four/five recitations | Hindi | 17 | 1 | 1 |

All four targets also appeared in each provider’s six-passage selection. These
explicit subject queries establish basic reachability, not broad retrieval parity
or the quality of generated Guidance answers. Browser answer rendering used
mocked model responses and real published source records.

## Checks

Run the complete Python and Node suites, then build Jekyll and validate public
exports, embedding coverage and Learn redirects. Browser review covers English
and Hindi, desktop/mobile layout, all 21 source/navigation routes, supporting
sections, alternate-name search, homepage/Library discovery and absent media.
