# Hanumat Pancharatnam: text-only collection

The six numbered verses of the selected
[Sanskrit Documents reference](https://sanskritdocuments.org/doc_hanumaana/hanumatpancha.html)
are published under `/hanumat-pancharatnam/`, with English/Hindi explanations,
word meanings, ISO 15919 transliteration and reading navigation. The collection
registry supplies the homepage and Library entry. Images and audio are deferred:
all pages set `audio_available: false`, have no image reference, and use the
existing text-only collection behavior, including exclusion from the book selector.

## Source and boundaries

The hymn begins `वीताखिलविषयेच्छं`. Its title means “five gems”: verses 1–5 are
the principal hymn, and numbered verse 6 is a four-line *phalashruti*, a statement
of the fruit of recitation. All six belong in the reading sequence. The title
and unnumbered colophon are separate canonical non-verse material; the landing
page displays the colophon separately.

The colophon names Shankara Bhagavat, traditionally identified as Adi
Shankaracharya. This is a traditional attribution, not an independently verified
historical authorship or composition date. The collection is distinct from other
similarly named Pancharatna hymns.

`scripts/parse-hanumat-pancharatnam.py` reads the marked source metadata through
`source_lines()`, retains the original wording, punctuation, spaces, hyphen and
Devanagari numbering, and records inclusive source line ranges. Malformed
metadata, unknown material, out-of-order numbers and truncated verses fail
before the canonical file is written. No modern English translation or repeated
Sanskrit block from the reference page is incorporated.

## Generation and review

The six drafts use the existing SDK prompt/parser and the reviewed OpenAI
`gpt-6.2-sol` Responses profile: low reasoning effort, 8,192-token output cap,
no automatic retries and no media generation. Verses 1, 3 and 6 were inspected
before generating the other three. Model selection for chat is unchanged.

[Evidence](../evidence/hanumat-pancharatnam-text/README.md) retains the unmodified
parsed drafts, request hashes, usage and a field-level publication edit log.
Roman forms are derived deterministically from the unchanged source. Review
shortens repeated provenance and keeps the textual context close to each verse.
In verse 3, `अनिलदिष्टं` is rendered as the Wind's good fortune, parallel to
Anjana's good fortune in verse 2. The arrows compound allows an image of going
beyond Kama's arrows or surpassing their speed; mastery of desire is labeled
as an interpretive reading. Verse 5's “I saw” remains the speaker's poetic
statement, without an invented biographical setting. Verse 6 retains the stated
worldly enjoyments and devotion to Shri Ram, separately from contemporary
practice suggestions. Review is by an assistant, not independent scholarly
certification.

## Retrieval and checks

Both enabled indexes gain six English and six Hindi entries using their exact
registered models: OpenAI `text-embedding-3-small` (1,536 dimensions) and Hugging
Face `paraphrase-multilingual-mpnet-base-v2` (768 dimensions). Existing collection
payloads are preserved. Hugging Face uses its cached model, unchanged 128-token
limit and normalization settings, checked against unchanged reference inputs.
Coverage and dimensional compatibility do not establish ranking quality.
Bedrock remains unchanged and disabled pending its separate validation.

Run the [publication checks](validation.md): the collection source/publication
regressions, complete Python suite, embedding coverage/checksums, site build,
export/schema validator and desktop/mobile English/Hindi inspection. Check all
six navigation routes, the sixth verse's concluding label, homepage/Library
cards, absent media controls and absence from the book selector.
