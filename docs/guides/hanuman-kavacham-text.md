# Hanuman Kavacham: text-only collection

The selected seventeen-verse [Shlokam reference](https://shlokam.org/shloka/hanuman-kavacham.htm)
is published under `/hanuman-kavacham/`, with English/Hindi meanings, word
glosses, ISO 15919 transliteration, textual context and practical reflections.
The collection is enabled on the homepage and Library. Images and audio are
deferred; all pages set `audio_available: false` and have no image reference.
The book generator excludes text-only collections until it supports their covers.

## Source and reading boundaries

The saved `data/sources/hanuman-kavacham.txt` remains unchanged. The parser uses
the shared metadata reader, requires all seventeen printed numbers in order and
preserves the source lines exactly. The opening viniyoga and closing colophon
are canonical non-verse entries, displayed separately on the landing page.
The opening names Vasistha as rishi; this is not an independently verified
historical authorship claim. This selection is distinct from Panchamukha Kavacham.

Verses 1–4 praise Hanumanji, verse 5 praises Ram's name, and verses 6–14 invoke
protection of the body and times of day. Verse 15 begins the recitation-and-fruit
sentence continued in verse 16; verse 17 closes the prayer. A `shloka` here means
a numbered verse in this selected reference, not a claim that all seventeen
have the same meter or length.

Verse 10's `करावक्ष जयी`, `भविष्यद्र्बह्मा` and `मति मतां` remain as printed.
The glosses identify probable meanings without normalizing the Sanskrit or
inventing a story about future Brahma. Verse 17 also has uncertain syntax and
spacing; its literal rendering and interpretation explicitly qualify their sense.
The literal assurances of health, longevity and victory are preserved as devotional
claims, separately from practical reflection and ordinary safety or medical care.

## Generation and review

Drafts use the same reviewed OpenAI `gpt-6.2-sol` Responses profile as Stuti:
low reasoning effort, an 8,192-token output cap, no automatic retries, and the
existing SDK prompt/parser. Source-specific instructions distinguish textual
ambiguity, poetic imagery and continuity from invented composition narratives.
The opening verse and difficult verses 10 and 17 were inspected before the
remaining drafts were requested. Model success alone is not a quality pass.

[Evidence](../evidence/hanuman-kavacham-text/README.md) preserves unmodified
SDK-parsed drafts, per-request hashes and usage, and a field-level publication
edit log. Roman forms are derived deterministically from the unchanged source.
Review is by an assistant, not independent scholarly certification. This workflow
does not change the chatbot or authorize unattended publication of other texts.

## Retrieval and validation

Both enabled indexes—OpenAI `text-embedding-3-small` and Hugging Face
`paraphrase-multilingual-mpnet-base-v2`—receive seventeen English and seventeen
Hindi documents from the reviewed pages. Existing payloads are preserved.
Hugging Face retains its existing 128-token limit and normalization settings;
unchanged reference inputs check compatibility. Coverage is not ranking quality.
Bedrock and the blocked Nemotron embedding work remain unchanged.

Follow [validation](validation.md): source fidelity and malformed-input tests,
published text and navigation checks, embedding coverage/checksums, Jekyll build,
export/schema checks, and desktop/mobile English/Hindi rendering. Check the
homepage and Library cards, all seventeen reading routes, no unavailable media,
and exclusion from the book selector.
