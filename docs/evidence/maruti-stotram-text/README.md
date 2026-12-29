# Maruti Stotram evidence (#89)

- `shloka-*.generated.json`: unchanged SDK-parsed text drafts.
- `evaluation.json`: model, SDK prompt hashes, request hashes, usage and pilot scope.
- `publication-edits.json`: field-level corrections from drafts to publication.
- `embeddings.json`: matching models, dimensions, document hashes and local HF
  compatibility checks; all pre-existing collection payloads remain unchanged.

Assistant editorial review is not independent Marathi scholarly certification.
Pronunciation guidance and media are deferred to #109. See
[publication notes](../../guides/maruti-stotram-text.md) for source decisions.

Local validation on 2026-12-28:

- Python source/publication tests and Node regression suite pass.
- Both enabled embedding indexes have seventeen English and seventeen Hindi entries.
- Jekyll production build and agentic export checks pass.
- Chromium checks all seventeen source texts, bilingual titles and reading links
  at 1440, 390 and 320 pixels, plus homepage/Library discovery, search results,
  hidden media, book exclusion and no horizontal overflow.
- Desktop/mobile screenshots were inspected locally; screenshots are not checked in.
