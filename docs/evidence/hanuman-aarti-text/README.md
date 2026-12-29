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

Local validation (2026-12-28): all 89 Python tests and 133 Node tests (including
Node 22, as used in CI) pass, along with
Jekyll build, both embedding coverage audits and agentic exports. Chromium checks
all twelve pages in both languages at 1440, 390 and 320 pixels: original text,
titles, navigation, homepage/Library discovery, alias search, hidden media/book
controls and no horizontal overflow. Desktop/mobile screenshots inspected locally.

After the Sources and References feature merged, the Aarti source was added to
the shared registry and the bibliography assertion changed from a fixed total
to checking every registered entry exactly once. The unrelated support-intake
concurrency test now forces out-of-order arrival and retries the actual accepted
request, rather than assuming the first submitted request wins. Production
rate-limit behavior is unchanged. Production/preview builds and export checks pass.

Retrieval scope is focused passage selection, not a live chat/reranker evaluation.
One OpenAI Hindi probe also selected a pre-existing Bahuk entry
(`/hanuman-bahuk/ghanakshari-20/`) that source verification rejects for missing
published text. It is recorded as an existing exclusion, not counted as a valid
citation or changed in this collection PR. Every new Aarti source is checked
against its English/Hindi export.

The original text was visually checked against all three pages of the selected
PDF. Review is by the assistant; independent scholarly or pronunciation
certification is not claimed. See [source and publication notes](../../guides/hanuman-aarti-text.md).
