# Maintaining Sources and References

The reader-facing bibliography is `/sources/`, linked from the footer, Sacred Texts
and collection pages. `_data/references.yml` owns the selected text editions,
background references, provenance gaps and proposed or retired sources. It is the
shared inventory; this guide and `data/sources/README.md` explain procedures and
textual details rather than maintaining competing bibliographies.

When adopting, changing or retiring a source, update its registry entry in the
same change as the content. Use a stable `id`, bilingual `edition`, `use` and
`note` fields, and the original reference URL where known. Associate each enabled
collection with exactly one entry using `collection`. A collection's attribution
and title come from `_data/collections.yml`; do not invent an edition, translator,
date or historical authorship to fill a gap.

- `texts`: selected collection inputs. Use `status: in-use` for current sources,
  `selected` while reconciliation is pending, or `provenance-gap` where the edition
  is not recorded. State partial publication or unresolved readings in `note`.
- `background`: references cited in published `puranic_context`. Match their
  `context_source_name` to the actual source name. The page derives its verse links
  from published documents, not merely from an index or a saved source file.
- `proposed`: research candidates, including #20, with `status: proposed`; these
  must not be presented as integrated sources.
- `retired`: retain useful provenance for a former reference with `status: retired`
  and explain its replacement or retirement.

A saved source, populated embedding index, published page count or successful
model request does not establish source fidelity. For example, Sankat Mochan's
selected reference still awaits reconciliation; the Chalisa's original edition
is not recorded. Preserve these qualifications until evidence supports a change.
Original work, selected transcription/edition, and site-generated or reviewed
explanations are distinct. Follow the [source conventions](../../data/sources/README.md)
for exact wording, metadata blocks, credits and editorial exceptions.

## Learn references

`_plugins/references.rb` derives external links from the **published, pinned**
Learn chapters, preserving citation titles and linking to each chapter for exact
passage references and qualifications. This includes scholarship, modern
retellings and further reading, not only scriptures. It excludes local/project
navigation and licence links. No external content is fetched during a build.
The guide's attribution, revision and licence come from `_data/chalisa-learning.json`.

Edit guide citations upstream in `hanuman-guide`, then update the pin and import
snapshots using the [Learn workflow](chalisa-learning.md). Do not hand-edit the
imported prose or duplicate its links into a second bibliography. The bibliography
has Hindi navigation and explanations; citation and chapter titles retain their
original wording because the guide is English-only. Inclusion here does not
make a linked work available to runtime Guidance retrieval.

## Checks

Run `./venv/bin/python -m unittest discover -s tests -p 'references_test.py' -v`
in the configured Bundler environment, and build Jekyll. Verify `/sources/` in
English/Hindi, footer and collection links, section anchors, expanded Learn lists,
keyboard access and mobile layouts. The tests check reference coverage and links
against checked-in content; they do not certify translations or external website
availability. Review changed external links separately when selecting a source.
