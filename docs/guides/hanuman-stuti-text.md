# Hanuman Stuti: text-only collection

All four shlokas from the selected [Sanskrit Documents reference](https://sanskritdocuments.org/doc_hanumaana/hanumatstuti.html)
are available under `/hanuman-stuti/`, with English/Hindi explanations,
word meanings, deterministic ISO 15919 transliteration and reading navigation.
The collection is enabled on the homepage and Library. Images and audio are
reserved for later work; the pages declare no image and set
`audio_available: false`. The collection card uses no cover-image request.

## Source and review

`data/sources/hanuman-stuti.txt` is unchanged. The collection parser reads its
marked metadata through the shared reader, preserves the wording and printed
numbers, and records inclusive source line ranges. The title and closing formula
are canonical non-verse material, separate from `shloka-01`–`shloka-04`.
The source page attributes the hymn to Ananda Ramayana, Manohara Kanda; this is
recorded as the selected reference's attribution, not an independent source study.

Four drafts were generated with `gpt-6.2-sol` using the existing SDK prompt/parser
and the previously evaluated OpenAI Responses transport: low reasoning effort,
an 8,192-token output cap, no automatic retries and no media generation. All four
requests completed. This was a small reviewed Sanskrit collection, not a change
to the chatbot model or approval for unattended generation of other collections.

[Preserved evidence](../evidence/hanuman-stuti-text/README.md) includes the
unedited SDK-parsed drafts, request hashes, usage and every publication edit.
Review shortened repeated context, clarified reading continuity, aligned a
compatibility translation field, and derived Roman forms directly from source.
The Sanskrit was not rewritten. The final shloka's literal assurance remains in
the translation; the interpretation and practical suggestions are separately
labeled. Review was by an assistant and is not independent scholarly certification.

## Retrieval and validation

The OpenAI and Hugging Face indexes each gain four English and four Hindi
entries. Existing collection payloads are unchanged. OpenAI remains the default;
Bedrock is unchanged and still disabled pending its separate validation.
Hugging Face uses the existing cached model with its 128-token limit; coverage
does not by itself demonstrate ranking quality. Generation details and input
hashes are recorded in the evidence directory.

Run the applicable checks from [validation](validation.md), including the Stuti
source/publication tests, embedding coverage audit, site build and export checks.
Confirm the homepage card, Library, all four pages and English/Hindi navigation
at desktop and mobile widths. The homepage uses the shared collection registry and card include, so enabling
the collection adds its card without maintaining a separate homepage list.
