# Maruti Stotram text collection

Issue #89 publishes one Marathi Maruti Stotram / Bhimarupi collection. Artwork,
spoken recitation and Marathi pronunciation review remain in #109.

## Source and readings

The [selected Chinmaya reference](https://chinfo.org/maruti-stotra-bhimrupi-maharudra/)
attributes the hymn to Samarth Ramdas. The original seventeenth-century Marathi
is preserved in [the definitive source](../../data/sources/maruti-stotram.txt);
modern translations, commentary and the linked recording are excluded.

- All seventeen numbered verses are retained. The title and unnumbered colophon
  remain separate canonical nonverse material; the colophon appears on the landing page.
- Verse 16 says fifteen. Preserve that wording and the reference's seventeen
  entries; the discrepancy does not establish an interpolation history.
- Preserve unusual readings, including `धूर्त`, `माईली` and `नि:संदेहो`.
  `धूर्त` is read positively as resourceful in this devotional context.
  Provisional readings of `ध्वजांगे`, `माईली` and `नागरा` are identified on their pages.
- In verse 9, Drona is compared with Mandara; Mandara is not the mountain uprooted.
  In verse 17, `रामदासीं` means among Shri Ram's servants.
- Literal devotional assurances remain distinct from contemporary applications.
  Cosmic imagery is not presented as measurement, nor blessings as guaranteed outcomes.

## Content and indexes

The installed SDK 0.103.0 prompt/parser was used with the existing reviewed
`gpt-6.2-sol` Responses profile (low reasoning, 8192 output-token cap).
Verses 1, 9 and 16 formed the pilot before the remaining drafts. All seventeen
received assistant editorial review against the source; this is not independent
Marathi scholarly certification. [Drafts and request records](../evidence/maruti-stotram-text/evaluation.json)
and [publication edits](../evidence/maruti-stotram-text/publication-edits.json)
record the process, including the missing English context supplied for verse 13.

ISO 15919 is derived from the unchanged printed Marathi and exact word tokens.
It is spelling-based transliteration, not a phonetic transcription; generated
pronunciation coaching is omitted pending #109. The collection is `text_only`,
audio is disabled on every page, and the book generator excludes it.

Both enabled indexes add seventeen English and seventeen Hindi entries using
their existing models: OpenAI `text-embedding-3-small` (1536 dimensions) and
`sentence-transformers/paraphrase-multilingual-mpnet-base-v2` (768 dimensions).
Existing collection payloads are unchanged. The local HF run uses revision
`4328cf26390c98c5e3c738b4460a05b95f4911f5`, checks compatibility against two
preserved reference vectors, and makes no provider substitution. See
[embedding evidence](../evidence/maruti-stotram-text/embeddings.json).

## Validation

```bash
./venv/bin/python scripts/parse-maruti-stotram.py
./venv/bin/python -m unittest discover -s tests -p 'test_*.py' -v
./venv/bin/python scripts/check-embedding-coverage.py --provider openai
./venv/bin/python scripts/check-embedding-coverage.py --provider huggingface
bundle exec jekyll build
```

Check all seventeen pages in English/Hindi, reading navigation, homepage/Library
discovery, search, agentic exports, narrow screens, hidden media and book exclusion.
