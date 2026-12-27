# Hanumat Pancharatnam publication evidence

This directory records six reviewed text-only drafts and their publication edits.
The definitive Sanskrit and original line references are maintained in
[`data/sources/hanumat-pancharatnam.txt`](../../../data/sources/hanumat-pancharatnam.txt)
and the [canonical YAML](../../../data/verses/hanumat-pancharatnam.yml).

- `shloka-01.generated.json`–`shloka-06.generated.json`: unmodified SDK-parsed
  model drafts. These are evidence, not the corrected publication text.
- `evaluation.json`: model/profile, SDK revision, request hashes, durations,
  completion status and token usage. Only final answer text was parsed; no
  private model reasoning or credentials are stored.
- `publication-edits.json`: every text-field change from each original draft to
  the reviewed pages. Navigation, source and generation metadata are assembled
  separately and are tested independently.
- `embeddings.json`: exact provider/model/dimensions, input document hashes,
  generation settings, unchanged-reference checks and preservation of existing
  collection payloads.

The first, third and sixth drafts were reviewed before generating the remaining
verses. The [publication notes](../../guides/hanumat-pancharatnam-text.md) explain
the compound readings, the five-plus-one structure and review limits. Sanskrit
text is unchanged. These records document assistant review, not independent
scholarly certification or a retrieval-quality evaluation.
