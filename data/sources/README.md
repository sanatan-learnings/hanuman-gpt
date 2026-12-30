# Sources

Selected input texts and their transcription/editing conventions live here.
Selection identifies the edition used by this project; it does not establish a
universal definitive text or historical authorship.

The maintained inventory is [`_data/references.yml`](../../_data/references.yml),
rendered on the website’s [Sources and References](https://hanumanji.ai/sources/)
page alongside references from the pinned Learn chapters. Maintenance rules follow;
detailed parser and editorial notes remain below.

## Maintaining Sources and References

When adopting, changing or retiring a source, update `_data/references.yml` in the
same change. Each enabled collection needs one entry with a stable `id`, its
`collection` key, bilingual `edition`, `use` and `note`, and the original URL where
known. Titles and author attributions come from `_data/collections.yml`.

- `texts`: current collection inputs (`status: in-use`), selected references awaiting
  reconciliation (`selected`), or an edition not yet recorded (`provenance-gap`).
- `background`: sources cited in published `puranic_context`; `context_source_name`
  must match the citation. The page derives its verse links from published pages.
- `proposed` / `retired`: keep candidates and former sources clearly separated from
  current sources, with matching status and an explanation of their intended use
  or replacement.

State partial coverage and unresolved readings. Keep original work, selected
edition and site explanations distinct; do not invent missing provenance or treat
page counts and indexing as evidence of source fidelity. Readers see a compact
bibliography with expandable notes; pending reconciliation stays visible.

Learn references are derived at build time from the published, pinned chapters.
Edit citations upstream in `hanuman-guide`, then update the pin and snapshots using
the [Learn workflow](../../docs/guides/chalisa-learning.md). Do not duplicate those
links or edit imported prose here. Original citation titles remain in their source
language; listed links are not automatically indexed for Guidance.

Check the registry and rendered links with
`./venv/bin/python -m unittest discover -s tests -p 'references_test.py' -v` in the
configured Bundler environment, then build Jekyll. Review `/sources/` in English
and Hindi on mobile/desktop, including browse cards, details, keyboard access and
collection links. Check changed external references separately; tests do not
certify their availability or textual accuracy.

## Files

### Mahabharata: Hanuman–Bhima encounter

- **File**: [mahabharata-vana-parva-hanuman.txt](mahabharata-vana-parva-hanuman.txt).
- **Edition**: Kisari Mohan Ganguli's public-domain English translation, Vana Parva,
  Tirtha-yatra Parva, complete sections CXLV–CL (145–150), from the
  [Internet Sacred Text Archive](https://sacred-texts.com/hin/m03/m03145.htm),
  accessed 2026-12-29. Each section URL is recorded in the marked metadata block.
  These are English section numbers, not Sanskrit verse numbers.
- **Extraction**: Narrative paragraphs and section headings; HTML entities decoded
  and paragraph whitespace normalized. Ads, navigation, page-number anchors and
  `[paragraph continues]` furniture excluded. Page-break paragraph splits, spelling,
  punctuation and apparent transcription errors retained. No modern commentary or
  annotations copied. The selected historical text includes social prescriptions;
  preserving it does not endorse those prescriptions as present-day guidance.
- **Use**: Nine curated bilingual episodes and four reviewed Chalisa connections.
  Review was against this English transcription, without Sanskrit collation or
  external scholarly review. The Mahabharata is an Itihasa, not a Purana; the
  existing `puranic_context` field accommodates these background connections.
  The nine background pages are searchable and available to live Guidance, distinct
  from verse collections. Each preserves the English source section alongside the
  reviewed bilingual summary. See
  [index validation and rebuilding](../../docs/reference/puranic-context.md#hanumanbhima-reviewed-source).

### Hanumat Vandana

- **Selected source**: [Sanskrit Wikisource, revision 338573](https://sa.wikisource.org/w/index.php?title=श्रीरामनामसंकीर्तनम्&oldid=338573), Śrī Hanumat Pranama section of Śrī Rāmanāmasaṅkīrtanam.
- **Scope**: The section heading and all seven numbered Sanskrit verses, in order. The closing line of the enclosing work is outside this section.
- **Credit and reuse**: Sanskrit Wikisource contributors, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The saved transcription and its reformatted copies retain that license. The Sanskrit Documents compilation was considered for comparison.
- **Files**: [Saved source](hanumat-vandana.txt), [review and parallels](../../docs/guides/hanumat-vandana-text.md).

### Anjaneya Suprabhatam

- **Selected source**: [Learn Sanskrit's Śrīmad Āñjaneya Suprabhātam](https://learn-sanskrit.org/stotras/hanuman/shrimadanjaneyasuprabhatam/), using the Sanskrit text identified there as public domain.
- **Scope**: Opening salutations and an unnumbered meditation followed by 11 shlokas. The [Shlokam presentation](https://shlokam.org/shloka/hanuman-suprabhatam.htm) has an additional dawn invocation and refrain.
- **Files**: [Saved source](anjaneya-suprabhatam.txt), [canonical shlokas](../verses/anjaneya-suprabhatam.yml), and [parser](../../scripts/parse-anjaneya-suprabhatam.py).

### Original language labels

Record the collection's primary original language in `_data/collections.yml`
as `source_language`, using a language tag listed in `_data/source-languages.yml`.
Use `additional_source_languages` for distinct passages in another language
and set `source_language` in those pages' front matter. Sundar Kaand uses
Awadhi by default and Sanskrit for its three opening shlokas.

The [Learn chapter on the Chalisa](../../_learning/04-understanding-the-hanuman-chalisa.md)
identifies its language as Awadhi. The saved Sundar Kaand text preserves both
its Sanskrit opening and the Awadhi that follows. Bajrang Baan is predominantly
Awadhi, with Braj forms in the [comparative reading](https://bajrangbaanlyrics.co.in/bajrang-baan-lyrics-in-english/).
Hanuman Bahuk and Sankat Mochan Hanumanashtak are Braj Bhasha (see the
[Bahuk overview](https://en.wikipedia.org/wiki/Tulsidas) and the
[Hanumanashtak language notes](https://pramanabharat.com/sankatmochan-hanuman-ashtak/)).
The two Kavacham collections, Hanuman Stuti and Hanumat Pancharatnam use Sanskrit.
Maruti Stotram uses Marathi and the selected Hanuman Aarti is catalogued as
traditional Hindi, following the collection source notes below.

### Hanuman Aarti

- **File**: [hanuman-aarti.txt](hanuman-aarti.txt)
- **Selected source**: [Chinmaya Mission Columbus PDF](https://chinmayamissioncolumbus.org/wp-content/uploads/2021/05/Hanuman-Arati.pdf), all three pages visually checked, accessed 2026-12-28.
- **Scope**: Twelve numbered Hindi couplets, including the opening refrain once. Preserve printed words, spacing, hyphens and bare closing numbers; no additional author-signature couplet is imported from another version.
- **Attribution/reuse**: Traditional; the reference names no author. Only the underlying traditional prayer is transcribed, excluding the modern English translation, Roman text and layout. See [source and review notes](../../docs/guides/hanuman-aarti-text.md).
- **Parser**: `./venv/bin/python scripts/parse-hanuman-aarti.py`; retains source line/page references and rejects incomplete or reordered input before writing.

### Maruti Stotram (Bhimarupi)

- **File**: [maruti-stotram.txt](maruti-stotram.txt)
- **Source**: [Chinmaya International Foundation](https://chinfo.org/maruti-stotra-bhimrupi-maharudra/), accessed 2026-12-28; original Marathi only, traditionally attributed to Samarth Ramdas.
- **Structure**: Seventeen numbered two-line verses, with title and closing colophon preserved separately. Verse 16's internal reference to fifteen is retained without changing the seventeen-entry sequence.
- **Parser**: `./venv/bin/python scripts/parse-maruti-stotram.py`. See [publication notes](../../docs/guides/maruti-stotram-text.md) for readings and review limits.

### sundar-kaand-wikipedia.txt
- **Source**: https://hi.wikipedia.org/wiki/%E0%A4%B8%E0%A5%81%E0%A4%A8%E0%A5%8D%E0%A4%A6%E0%A4%B0%E0%A4%95%E0%A4%BE%E0%A4%A3%E0%A5%8D%E0%A4%A1
- **Description**: Sundar Kaand from Ramcharitmanas by Goswami Tulsidas (Wikipedia version)
- **Format**: Plain text with Devanagari script
- **Project authority**: This checked-in Wikipedia snapshot is the definitive input for Sundar Kaand. Parse this file faithfully; do not replace its text or force totals from another edition.
- **Parsed structure**: 598 entries:
  - 3 opening shlokas
  - 526 chaupais (one source line per entry; both `।` and `॥` endings occur)
  - 62 two-line doha parts, including separate क/ख entries for source numbers 39, 49, and 56
  - 6 four-line chhanda stanzas in 3 sections (3 + 2 + 1)
  - 1 soratha at source number 12
- **Numbering**: The main source references run from 1 through 60, including the soratha at 12. Excluding that soratha gives 59 doha numbers; the three additional ख parts yield 62 doha entries. These are entry counts under the project's parsing convention, not a claim about other editions.
- **Non-verse material**: Provenance header, श्लोक heading, and four closing lines are retained in canonical `_meta.nonverse` with source line references.
- **Editorial notes**: Preserve the source unchanged, including apparent transcription artifacts such as `देखेउँûमैं` and `गर्जéा`. Any wording correction requires a separate documented editorial decision.
- **Parsing audit**: [Issue #14](https://github.com/sanatan-learnings/hanuman-gpt/issues/14) concerns source-to-YAML fidelity. The old 522/58 counts came from a lossy parser and are not evidence of missing source verses.

### hanuman-bahuk.txt
- **Source**: https://navbharattimes.indiatimes.com/astro/religion-rituals/arti-bhajan/hanuman-bahuk-path-lyrics-in-hindi/articleshow/120234026.cms
- **Retrieved**: 2026-05-31
- **Description**: Hanuman Bahuk by Goswami Tulsidas — devotional hymn composed during illness
- **Format**: Plain text with Devanagari script; meter section headers (छप्पय / झूलना / घनाक्षरी / सवैया) kept inline
- **Structure**: 44 verses across mixed meters — छप्पय (1-2), झूलना (3), घनाक्षरी (4-15), सवैया (16-19), घनाक्षरी (20-35), सवैया (36), घनाक्षरी (37-44)
- **⚠️ Editorial notes**:
  - 7 consecutive duplicate lines (paste artifacts) were removed before saving — verses 3, 6, 9, 12, 15, 39, 42.
  - The saved source header records corrections of OCR verse numbers: 15 (`॥९५॥`), 21 (`॥२२१॥`) and 41 (`॥४२१॥`). See that header for the recorded editorial changes.

### Sankat Mochan Hanumanashtak reference

- **File**: [sankat-mochan-hanumanashtak.txt](sankat-mochan-hanumanashtak.txt)
- **Source**: [Sanskrit Documents: संकटमोचन हनुमानाष्टक](https://sanskritdocuments.org/doc_z_otherlang_hindi/sankatamochana.pdf), printed pages 1-2 (PDF pages 2-3), accessed 2026-12-23. Text updated March 13, 2015; PDF typeset April 25, 2022. Encoding/transliteration by Girish Beeharry; additional proofreading by Anil Gur and Sunder Hattangadi.
- **Structure**: Eight numbered padas, headed मत्तगयन्द छन्द in this edition. The PDF's appended doha, closing prayers and colophon are intentionally excluded from this collection.
- **Project authority**: This user-selected Sanskrit Documents edition is the definitive input for this collection.
- **Metadata**: Provenance and editorial notes are enclosed in the leading `SOURCE METADATA` block, separate from the hymn.
- **Method**: Transcription from the PDF text with whitespace normalized and page furniture excluded. The file records provenance and editorial conventions. Preserve this edition's readings, including रबि, सोक, प्रान, द्रोन and जुद्ध; do not silently combine editions. This designation governs the project pipeline rather than claiming a universal edition.
- **Status**: Normative reference for correction work. The existing canonical YAML, published explanations, audio, images and retrieval indexes have not yet been reconciled with it. Eight existing pages do **not** establish complete or accurate coverage.
- **Known discrepancies requiring correction**:
  - Current `pada-02` repeats a line about a lion form instead of the reference's account of the disguised meeting, and omits the refrain.
  - Reference padas 5 (Sanjivani/Lakshman) and 6 (Nagapasha/Garuda) are absent from the current YAML.
  - Current `pada-05` corresponds to reference pada 7 (Ahiravan); current `pada-06` corresponds to reference pada 8 (the devotee's appeal).
  - Current `pada-07` and `pada-08` do not occur in this reference.
- **Follow-up**: Reconcile all eight padas against this source, review dependent explanations and navigation, and rebuild affected media and retrieval data from the corrected text. Do not merely replace Devanagari inside pages whose explanations still describe different verses.

### Hanuman Kavacham reference

- **File**: [hanuman-kavacham.txt](hanuman-kavacham.txt)
- **Source**: [Shlokam: Hanuman Kavacham](https://shlokam.org/shloka/hanuman-kavacham.htm), accessed 2026-12-24; selected as the project's definitive input.
- **Structure**: One opening viniyoga, 17 numbered verses and one closing colophon. Preserve the opening and closing separately from the numbered sequence; verse lengths vary.
- **Extraction**: Only Sanskrit display fields, in page order. Original readings and ASCII verse numbers are retained, including unusual wording/spacing in verse 10; no spelling or grammatical corrections were made. Provenance and editorial notes are inside the marked metadata block.
- **Scope**: This is the shorter Hanuman Kavacham, distinct from Panchamukha Hanumat Kavacham. English translations, transliteration and page commentary are not included.
- **Publication**: `scripts/parse-hanuman-kavacham.py` preserves all seventeen numbered verses with source line ranges; the opening and colophon remain separate. Text-only English/Hindi pages and OpenAI/Hugging Face indexes cover the sequence. Unusual readings in verses 10 and 17 are qualified in the explanations. Images and audio remain deferred; see [publication notes](../../docs/guides/hanuman-kavacham-text.md).

### Hanuman Stuti reference

- **File**: [hanuman-stuti.txt](hanuman-stuti.txt)
- **Source**: [Sanskrit Documents: श्रीहनूमत्स्तुती](https://sanskritdocuments.org/doc_hanumaana/hanumatstuti.html), accessed 2026-12-24; selected as the project's definitive input. The page attributes it to `Ananda Ramayana, Manohara Kanda.13-8-11` and credits N. Balasubramanian for encoding/proofreading.
- **Structure**: Four numbered two-line verses centered on Hanuman's twelve names; an unnumbered `॥ ॐ तत्सत् ॥` closing formula is retained separately. This is the selected Ananda Ramayana-attributed Stuti, not a Lanka Kanda text.
- **Extraction**: Sanskrit only, preserving the source title, wording and numbering, including `तस्य सर्व भयं`. Metadata is inside the marked block; English translations and commentary are excluded.
- **Publication**: `scripts/parse-hanuman-stuti.py` preserves all four numbered verses and records the title/closing formula separately in canonical metadata. The four text-only English/Hindi verse pages and OpenAI/Hugging Face retrieval entries are available. Images and audio remain deferred; see [publication notes](../../docs/guides/hanuman-stuti-text.md).

### Hanumat Pancharatnam reference

- **File**: [hanumat-pancharatnam.txt](hanumat-pancharatnam.txt).
- **Source**: [Sanskrit Documents: श्रीहनुमत् पञ्चरत्नम्](https://sanskritdocuments.org/doc_hanumaana/hanumatpancha.html), accessed 2026-12-25; selected by issue #88. Sanskrit encoding and proofreading credited to Raman Anantaraman.
- **Structure**: Five principal verses, a numbered sixth concluding verse (phalashruti), and an unnumbered colophon. The colophon traditionally attributes the hymn to Shankara Bhagavat / Adi Shankaracharya; this does not independently establish historical authorship.
- **Extraction**: Traditional Sanskrit only, transcribed from the first Sanskrit block; the repeated text, modern English translation and web-page furniture are excluded. Preserve the selected wording, spaces, punctuation, hyphen and Devanagari numbers, including `अनिलदिष्टं` and `पवनतपः पाकपुञ्जमद्राक्षम्`.
- **Scope**: The hymn beginning `वीताखिलविषयेच्छं`, distinct from other similarly named Pancharatna hymns. The parser uses the shared source reader and records the title and colophon separately from all six numbered entries.
- **Publication**: Text-only English/Hindi pages and matching OpenAI/Hugging Face retrieval entries; images and audio deferred. See [publication notes](../../docs/guides/hanumat-pancharatnam-text.md).

## Marking metadata in definitive texts

Use one explicit metadata block at the beginning of any new source text:

```text
--- BEGIN SOURCE METADATA ---
Source: https://example.org/selected-edition.pdf
Accessed: YYYY-MM-DD
Editorial notes: Edition details, credits and intentional exclusions.
--- END SOURCE METADATA ---

Original title and verse text begin here.
```

Parsers must read through `source_lines()` from `scripts/source_text.py` before
interpreting verse structure. It excludes only the marked block and retains
original file line numbers for source references. It rejects unmatched, nested,
repeated, unterminated or non-leading blocks instead of silently discarding text.
It does not recognize arbitrary comments or infer metadata from English words.

The Sundar Kaand parser now uses this reader. Existing source files without a
marked block remain compatible and retain their collection-specific header rules;
this change does not migrate their headers or alter their canonical output.
Sankat Mochan uses the marked format; its collection-specific parser remains
follow-up work. Titles and meter headings outside the block must still be handled
explicitly by each collection parser.

## Adding New Source Texts

When adding a new source text:

1. **Naming convention**: `<collection-name>-<source>.txt`
   - Examples: `hanuman-chalisa-sacred-texts.txt`, `sundar-kaand-gita-press.txt`

2. **Include header** with:
   - Collection name
   - Source URL
   - Date retrieved
   - Any relevant notes about the edition

3. **Format**: Plain text, UTF-8 encoding, Devanagari script

4. **Update `_data/references.yml`** in the same change, including actual usage and any reconciliation gaps; keep detailed parsing notes here.

### panchmukhi-hanuman-kavacham.txt
- **Selected reference**: https://sanskritdocuments.org/doc_hanumaana/panchamukha.html (Sudarshana Samhita attribution in the colophon).
- **Scope**: Complete Sanskrit display text: opening invocations, 28 introductory dialogue verses, 21 kavacham verses, seven unnumbered ritual/mantra sections, and colophon.
- **Boundaries**: Numbering restarts after the dialogue. The parser keeps the 21 main verses and supporting sections separate, with exact source line ranges and an ordered inventory of the complete source.
- **Publication**: Under [#108](https://github.com/sanatan-learnings/hanuman-gpt/issues/108), the owner selected the 21 main numbered verses for English/Hindi publication. The dialogue and unnumbered rituals are preserved separately in Sanskrit on the collection landing page.
- **Review**: Apparent source readings, joiners and eligibility/ritual claims are preserved, not silently corrected or endorsed. This text is distinct from the selected 17-verse Hanuman Kavacham. Comparing complete verses after ignoring whitespace, punctuation, joiners and digits found no exact duplicates in the existing Kavacham or Stuti sources; shared names/invocations are not evidence of identical works.

## Parsing

To parse a source text into structured YAML:

```bash
./venv/bin/python scripts/parse-sundar-kaand.py
```

The parser will:
1. Read the checked-in `data/sources/sundar-kaand-wikipedia.txt`.
2. Parse every verse in source order, retaining original numbering and source line ranges.
3. Generate `data/verses/sundar-kaand.yml`; fail on unknown lines or incomplete structures before writing output.

Run the source fidelity and regression checks with:

```bash
./venv/bin/python -m unittest discover -s tests -p 'test_*.py' -v
```

The parser and tests require PyYAML (`./venv/bin/python -m pip install PyYAML`), also supplied by the verse SDK.

## Quality Assurance

Before committing changes:
- [ ] Verify text accuracy against source
- [ ] Check Devanagari encoding (UTF-8)
- [ ] Ensure proper line breaks and verse structure
- [ ] Document any variants or editorial decisions
- [ ] Test parsing to structured YAML format
