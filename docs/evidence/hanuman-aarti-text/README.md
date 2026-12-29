# Hanuman Aarti review evidence

- `pada-*.generated.json`: unchanged SDK-parsed drafts.
- `evaluation.json`: pilot scope, model/SDK identifiers, request hashes and usage.
- `publication-edits.json`: field-level editorial corrections; tests reconstruct
  published draft fields from these records.
- `embeddings.json`: document hashes, matching models/dimensions and reference
  compatibility checks, with existing collection payloads unchanged.
- `retrieval.json`: four focused English/Hindi queries per provider over all enabled
  collections using the production passage-selection and source-verification helpers.
  Each expected Aarti passage ranks first or second and has a verified exported citation.

Local validation (2026-12-28): 67 Python tests and 132 Node tests pass, along with
Jekyll build, both embedding coverage audits and agentic exports. Chromium checks
all twelve pages in both languages at 1440, 390 and 320 pixels: original text,
titles, navigation, homepage/Library discovery, alias search, hidden media/book
controls and no horizontal overflow. Desktop/mobile screenshots inspected locally.

Retrieval scope is focused passage selection, not a live chat/reranker evaluation.
One OpenAI Hindi probe also selected a pre-existing Bahuk entry
(`/hanuman-bahuk/ghanakshari-20/`) that source verification rejects for missing
published text. It is recorded as an existing exclusion, not counted as a valid
citation or changed in this collection PR. Every new Aarti source is checked
against its English/Hindi export.

The original text was visually checked against all three pages of the selected
PDF. Review is by the assistant; independent scholarly or pronunciation
certification is not claimed. See [source and publication notes](../../guides/hanuman-aarti-text.md).
