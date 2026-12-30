# Homepage discovery and returning readers

The homepage retains three entry paths: meet Hanuman Ji, read or recite, and
seek guidance. Collection cards help readers choose a text; they are also shared
with the Library page. Both use `description_en` and `description_hi` from
`_data/collections.yml`; there are no separate homepage overrides. Keep each
description short and focused on the text’s distinctive subject or devotional
character. Counts, publication status and language availability are shown separately.

## Sacred Texts browsing

Homepage and Library share three browsing groups: praise and devotion, stories
of courage and service, and prayers for help and protection. Labels, introductions
and collection order live in `_data/sacred-texts.yml`. These are editorial entry
points, not exclusive traditional classifications. Assign each collection once;
enabled collections omitted from the groups remain visible under **More texts**.

Section links jump to visible headings. Cards use three columns on wide screens,
two on tablets and one on mobile, with compact spacing and a beginner label on
Hanuman Chalisa. Incomplete rows stay left-aligned at the same column width as
full rows. Publication counts
remain generated: mixed collections use **entries**, while `count_label_en` and
`count_label_hi` identify collections whose pages each represent a verse. A
complete collection shows **Complete · N verses/entries**; partial publication
shows **N of M verses/entries available**. Feature indicators still describe actual
published-page support and are explained by the shared legend below all groups.

## Availability and publication progress

`_plugins/homepage_discovery.rb` computes coverage on every Jekyll build. The
Gemfile explicitly loads it because github-pages disables automatic local plugin
discovery. No checked-in availability counts or browser API calls are required.

Only verse pages in enabled collections, with `layout: verse`, are counted.
Drafts, unpublished pages and future-dated pages are excluded. Canonical totals
come from `_meta.sequence` in `data/verses/*.yml` or `*.yaml`, with
`canonical_entries` as a fallback. Without an authoritative total, the UI says
that the total is not recorded; it does not declare the collection complete.
An exact match of published and canonical IDs establishes completeness when a
sequence exists. Publication completeness describes verse-page coverage, not
editorial review or availability of every feature.

The four compact indicators describe **published verse pages**:

- **Reading:** original Devanagari, Roman transliteration and English/Hindi literal
  translations are all present on a verse page. The [reader guide](../user-guide.html#features) gives separate counts for each. The legend distinguishes script, transliteration and translation;
  the existing pronunciation notes are English, not a separate Hindi guide.
- **Audio:** a nonempty local normal-speed or slow MP3 exists for a supported
  audio collection, and `audio_available` is not false. This checks file presence
  and size, not recording quality or decoding every MP3.
- **Meaning:** interpretive meaning exists in the selected interface language.
- **Images:** the page’s image points to a nonempty local file; a collection cover
  does not count. Local media paths must stay within the site source.

Zero coverage is “Not yet available”; some coverage is “Partial”; all published
pages is “Available”. A collection with no published pages never gets an
“Available” indicator. The guide’s counts make language differences visible. Cards use a single bottom row of symbols, about 10–15% of card height, with full screen-reader labels; they have no per-card disclosure. The compact shared key links to the reader guide.

Build output `/assets/data/homepage-discovery.json` includes per-collection counts
and `basic_support_gaps`, listing verse IDs missing original text, transliteration
or either translation. This is a content follow-up inventory, not permission to
regenerate scripture. In the source at issue #97, Hanuman Bahuk’s `ghanakshari-20`
and `jhulna-01` have missing English/Hindi literal translations; the cards expose
partial reading support. Review and fill these separately through the normal
content workflow.

Sparse checkouts without audio/images correctly report those assets unavailable
locally. Preview and production builds must use the full asset checkout. Do not
replace actual availability checks with an assumed collection-level media flag.

## Continue reading

`assets/js/reading-history.js` records the last published verse or guide chapter
visited on this browser, using `hanuman-reading-history-v1` in localStorage.
It stores only a path, language and optional section anchor, updating on page load and in-page fragment changes. It does not require
an account or send reading history to a server. Selecting “Clear history” removes
this entry; another reading visit can start a new history.

The homepage fetches the generated inventory only when saved history exists.
It uses current inventory titles and destinations rather than trusting stored
labels or URLs. Removed/unpublished destinations stay hidden. Guide chapters
resume in English, and visiting the Hindi translation notice does not replace
an existing reading location. Storage and inventory failures leave the normal
homepage available. Preview base paths are included in generated destinations.

## Daily reflection

`assets/js/home-teachings.js` selects an existing curated teaching using the local
calendar date. It is stable within a day and advances on adjacent dates, including
DST boundaries. The card shows one short thought and its source, with a link to
read the verse. There are no browsing controls or automatic transitions. Without JavaScript, the first teaching remains readable.

Three homepage entry cards offer an introduction, reading and guidance. They share
equal widths/heights on desktop and stack naturally on mobile. The beginner card
has a stronger green border and a “Start here” action, with an English-guide note.
A compact daily-reflection strip sits beneath them. Search and Sources and
References sit beside the Sacred Texts heading; the quiz remains in Learn and the
footer. The existing mobile bar offers Home, Learn, Texts, Guidance and Quiz.
The top banner contains branding and language selection, without navigation links. The collection feature legend stays
below the texts.

## Checks

```bash
node --test tests/homepage-discovery.test.mjs
BUNDLE_PATH=/path/to/bundle ./venv/bin/python -m unittest discover -s tests -p 'homepage*_test.py' -v
bundle exec jekyll build
```

The fixture build verifies publication filtering, per-language gaps, nonempty
media and opt-outs, canonical coverage and base paths. Browser review should
include first visits, reading/resume/clear, Hindi guide fallback, unavailable
storage, the reader guide’s feature details, keyboard controls and mobile overflow.
