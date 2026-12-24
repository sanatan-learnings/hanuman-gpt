---
layout: default
title: Machine-readable content
permalink: /content/
---
# Read and cite Hanumanji.ai content

The [v1 catalog](/content/v1/index.json) links to collection inventories and
published **Hanuman Chalisa Decoded** chapters. Select an entry's language, then
retrieve its JSON or Markdown export. No JavaScript, account or API key is needed.

## Find a verse

1. Fetch `/content/v1/index.json` and select a collection's `inventory_url`.
2. Find the stable ID, such as `sundar-kaand/chaupai-31`.
3. Follow `languages.en.json` or `languages.hi.json`. Absent language keys mean
   no published export in that language; do not synthesize one.
4. Read `content.literal_translation`, `content.interpretive_meaning` or other
   separately labeled fields. `source.text` is the original Devanagari.
5. Cite `canonical_url` with collection and ID. Use `sections` for citations to
   the specific supporting section. `position` is reading order, not a printed
   verse number; the latter is `source.printed_reference` when recorded.

For example:

- [English Sundar Kaand chaupai-31 JSON](/content/v1/en/verses/sundar-kaand/chaupai-31.json)
- [Hindi meaning for the same verse](/content/v1/hi/verses/sundar-kaand/chaupai-31.json)
- [English Markdown](/content/v1/en/verses/sundar-kaand/chaupai-31.md)
- [Sundar Kaand inventory and publication coverage](/content/v1/collections/sundar-kaand.json)

Inventory `canonical_inventory` lists identifiers and publication status, not
unpublished explanations. `canonical_entries` and `coverage_complete` are null
when no canonical sequence is recorded. Counts are generated from current files.
Published entries are not necessarily complete collections or reviewed translations.

## Read Decoded

The catalog's `decoded.entries` links to each published chapter. Chapters are
currently English-only; planned chapters have status metadata but no content
export. Each chapter includes its learning question, original imported Markdown,
section links, related verse pages and external reference links. References are
extracted from chapter links, not independently verified endorsements.

Chapter exports retain attribution, license and the pinned source revision from
[Hanuman Chalisa Decoded](https://github.com/sanatan-learnings/hanuman-chalisa-decoded).

## Interpret the fields

- `schema_version` identifies the versioned export contract, currently `1.0`.
- [Entry schema](/content/v1/entry.schema.json), [catalog schema](/content/v1/catalog.schema.json)
  and [collection schema](/content/v1/collection.schema.json) describe JSON records.
- `language` identifies the explanation language. `source.language` is a separate
  language code, or null when not explicitly recorded. Script alone does not
  establish whether a passage is Sanskrit, Awadhi or another language.
- `transliteration.scheme` is declared only where recorded. Pronunciation guidance
  is separate and is not an alternative translation. English pronunciation notes
  are not relabeled as Hindi content.
- Original text, literal translation, interpretation, story/context and contemporary
  application are distinct. Do not attribute contemporary advice directly to a
  scripture or treat an interpretation as the literal wording.
- Missing values are null or absent; they are not evidence that a source says nothing
  about a subject. `review_status: not_recorded` is not scholarly certification.
- Printed references, source lines and source sections fall back to the canonical
  verse data when absent on the published page. `source.reference` and
  `source.definitive_file` retain recorded canonical attribution/URL and source path;
  the original text always remains the published page's text.
- Scalar word meanings are treated as English-only; missing Hindi glosses remain
  null while the word and Roman spelling are preserved. Transliteration citations
  use the English reading view, where the shared section is visible.
- `provenance.content_sha256` identifies the exact published source file. A content
  revision is not a translation-quality score. Source references and generation
  metadata are provided only where recorded.
- Repository licensing does not establish licensing of every underlying text or
  asset. Preserve the per-source attribution/license information supplied.
- `media` links are included only for existing, nonempty local files. They are
  availability metadata; these exports do not generate or reconstruct media.

## Access and discovery

[The sitemap](/sitemap.xml) lists published content and the content documentation.
[/llms.txt](/llms.txt) is a discovery aid, not a guarantee that an AI service will
index or cite a page. Production robots adds the sitemap without introducing
crawler-specific or model-training policy changes. Preview builds disallow crawling
and set `X-Robots-Tag: noindex` on Cloudflare Pages.

Check the HTTP status before parsing a response. Missing exports return 404;
the error body may be HTML. Only languages listed in an entry's inventory are
available.

All exports are generated during a normal Jekyll build from the same documents
used by the website. The existing browser search index remains unchanged; these
exports add bounded, citable records and Decoded content rather than another
search engine. Live search APIs and MCP access are optional future work.
