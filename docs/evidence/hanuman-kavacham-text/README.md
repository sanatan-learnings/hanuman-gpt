# Kavacham text preparation evidence

- `shloka-*.generated.json`: unmodified SDK-parsed drafts; no hidden reasoning.
- `evaluation.json`: request hashes, model/SDK identifiers, API settings, usage
  and elapsed times. Credentials and raw provider response objects are excluded.
- `publication-edits.json`: every text-field change between those drafts and
  published pages. Page metadata, navigation and source fields are assembled
  separately. The source Sanskrit is not changed.
- `embeddings.json`: document hashes, model profiles, vector counts and
  compatibility checks. Existing collection payloads are preserved.
- `validation.json`: completed local source, test, build, export and browser checks.

Drafts and final explanations received assistant review against the selected
source. This is not an independent Sanskrit review or a live retrieval-quality
evaluation. See [publication notes](../../guides/hanuman-kavacham-text.md).
