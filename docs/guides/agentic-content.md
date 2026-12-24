# Agentic content access

Issue #66 adds static discovery, bounded JSON/Markdown retrieval and precise
citations for published verses and Hanuman Guide. It does not add a
chat/search service or MCP server. Existing browser search and embeddings remain
unchanged; no inference or media generation is involved.

## Build and source ownership

Run the normal `bundle exec jekyll build`. The site-owned generator in
`_plugins/agentic_content.rb` reads Jekyll's published verse documents, the
collection registry, canonical verse sequences and pinned imported Decoded
chapters. It emits exports only into the build destination; never commit `_site`
or edit exports as independent content.

The github-pages gem disables local plugin discovery. Gemfile explicitly requires
this site-owned safe generator alongside github-pages, so existing local and
Cloudflare build commands load it without disabling safe mode. A hosted builder
that ignores the repository Gemfile cannot generate these exports; use the
repository's bundled build pipeline.

Production GitHub Pages uses `.github/workflows/pages.yml` to build with this
Gemfile, validate the generated output and deploy the artifact. Its repository
publishing source must be **GitHub Actions**. See the [activation and live
verification steps](github-pages-publishing.md); the default branch builder can
publish chapter HTML while omitting this generator's exports and redirect pages.

Edit verses in `_verses/`. For Decoded, edit the source repository and run the
existing pinned import workflow; do not edit the imported chapters directly.
New published pages enter exports automatically. Draft, unpublished, future-dated
and disabled-collection verse pages are excluded. Planned Decoded chapters expose
status metadata only. Duplicate export paths fail the build.

## Contract

The public [content documentation](/content/) is generated from `content/index.md`.
The v1 catalog links to collection inventories and language-specific per-entry
JSON and Markdown. JSON Schemas live beside that catalog. Canonical verse
identifiers and the canonical sequence supply identity and reading position;
legacy display numbers are not assumed to be integers or printed references.

The export retains the page's original Devanagari. Source language and
transliteration scheme are null unless declared, rather than guessed from script.
Canonical printed references, source lines and section metadata are fallback values
when absent on the page; canonical source attribution/URL and definitive-file path
are retained. The published page's original text is never replaced by a canonical
variant. Transliteration citations select the English view because that shared
section is currently hidden in Hindi mode.

English/Hindi values are selected separately and absent content is represented
honestly. Phonetic notes currently have English instructions and are not relabeled
as Hindi. Scalar word glosses are English-only even on bilingual pages. Original text, translation, interpretation and contemporary application
remain distinct. Generation provenance is a small allowlist, not an unrestricted
export of arbitrary metadata.

Each record links to canonical HTML, available JSON/Markdown, and relevant section
anchors. HTML links back to its alternate exports. A SHA-256 digest identifies the
source file; Decoded also supplies its pinned upstream revision, attribution and
CC BY-SA license. Repository licensing is distinct from underlying source licensing.

`data/search.json` continues to power browser search. The new interface reuses its
source fields but adds Decoded, bounded retrieval, canonical inventory, source
provenance and citation anchors; it is not an independent content database.

## Hosting and crawler behavior

A content-scoped `content/404.html` disables Cloudflare's homepage/HTTP-200 SPA
fallback for missing exports, without changing other website routes. Clients
should check status before parsing JSON; a 404 error body can be HTML.

Initial production audit: `/robots.txt`, `/sitemap.xml` and `/llms.txt` all returned
HTTP 404. The generator now supplies these endpoints. The sitemap intentionally
lists published content/documentation, not preview URLs or exported duplicate
representations. No last-modified dates are invented.

Production robots adds the sitemap and preserves default access behavior; no
crawler-specific training preference is introduced. Existing Cloudflare bot/WAF
settings cannot be inferred from these files and have not been changed.
`llms.txt` is optional discovery documentation, not a guarantee of indexing.

Cloudflare Pages `_headers` declares JSON/Markdown content types and nosniff.
PR builds use `_config.preview.yml`; preview robots disallows crawling and the
headers set noindex. Canonical links still refer to production. Ordinary production
builds do not get those preview restrictions.

## Verification

```bash
bundle exec jekyll build
./venv/bin/python -m pip install PyYAML 'jsonschema>=4.18,<5'
./venv/bin/python scripts/check-agentic-content.py
./venv/bin/python -m unittest discover -s tests -p 'agentic_exports_test.py' -v
node scripts/check-chalisa-learning-links.mjs
```

The dedicated workflow checks actual built schemas, all published IDs and language
records, original-text/translation/gloss parity, source hashes, coverage, alternate
links, citation anchors, navigation, media file existence and Markdown staying raw.
Fixture builds cover disabled/draft/future/planned exclusions, subpath hosting,
missing languages, literal Liquid text, automatic new entries and preview policies.

Representative agent tasks: look up Sundar Kaand chaupai-31; retrieve Hindi only;
distinguish translation from interpretation; follow a Decoded chapter and related
verse; cite its exact section; report partial Sundar Kaand coverage accurately.
The checker reports payload sizes and counts to track request scope over time.

A live read-only search API or MCP wrapper can be considered later if these static
exports do not meet measured agent needs. They should reuse this content contract.
