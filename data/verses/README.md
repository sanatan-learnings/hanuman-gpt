# Canonical Verse Files

This directory contains the authoritative Devanagari text for all verse collections in YAML format. These are the single source of truth for all verses.

## File Format

All collection files follow a standardized format (see `TEMPLATE.yml` for reference):

```yaml
_meta:
  collection: collection-name
  source: Original source attribution
  description: Brief description
  sequence:
  - verse-id-01
  - verse-id-02
  # ... ordered list of all verses

verse-id-01:
  devanagari: [Devanagari text]

verse-id-02:
  devanagari: [Devanagari text]
```

### Key Features
- **`_meta.sequence`**: Ordered list of all verse IDs (used for navigation and numbering)
- **Verse IDs**: Use hyphens (e.g., `chaupai-01`, `doha-01`, `shloka-01`)
- **Direct key-value format**: Each verse ID maps directly to its content
- **Single-line Devanagari**: SDK handles formatting for display

## Collections

### hanuman-chalisa.yml
- **Source**: Traditional Hanuman Chalisa by Goswami Tulsidas
- **Total verses**: 43
  - 2 opening dohas (`doha-01`, `doha-02`)
  - 40 chaupais (`chaupai-01` to `chaupai-40`)
  - 1 closing doha (`doha-closing`)
- **Description**: Complete Hanuman Chalisa with 40 verses praising Lord Hanuman

### sundar-kaand.yml
- **Definitive input**: [`../sources/sundar-kaand-wikipedia.txt`](../sources/sundar-kaand-wikipedia.txt), the saved Hindi Wikipedia snapshot.
- **Total entries**: 598, in source reading order:
  - 3 shlokas (`shloka-01` to `shloka-03`)
  - 526 chaupais (`chaupai-01` to `chaupai-526`)
  - 62 doha parts (`doha-01` to `doha-62`)
  - 6 four-line chhanda stanzas (`chhanda-01` to `chhanda-06`) across 3 source sections
  - 1 soratha (`soratha-01`)
- **Numbering convention**: Main printed references run through 60, with the soratha at 12. Dohas 39, 49, and 56 each have two parts, counted separately: 59 doha numbers + 3 extra parts = 62 entries. IDs count entries by meter; they are not printed source numbers.
- **Provenance fields**: Each entry has `verse_type` and an inclusive, 1-based `source_lines: [start, end]` range. `source_number` retains the original printed number where present, including क/ख. Chhanda entries also have `source_section` because their printed numbering restarts.
- **Non-verse material**: `_meta.nonverse` records the provenance header, heading, and closing material. Blank lines are formatting. Together these records and the verse ranges account for every nonempty source line exactly once.
- **Editorial fidelity**: Only meter prefixes and printed number suffixes are removed from `devanagari`; source wording and apparent transcription artifacts are retained. See the [source notes](../sources/README.md).

#### Compatibility and regeneration

The 35 published verses (3 shlokas, chaupais 1–30, and dohas 1–2) retain their IDs, text, and global sequence positions. Their URLs and media paths remain valid. Tests verify these against the published frontmatter.

Unpublished entries after the repaired omissions are renumbered within their meters. In particular, legacy `soratha_01` becomes `soratha-01`. Do not use old unpublished IDs as source references; use `source_number` and `source_lines`. Existing verse scene IDs refer only to the unaffected published range; theme configuration is unchanged.

The previous 584-entry output (522 chaupais and 58 dohas, among other types) lost lines, misclassified doha parts, and omitted chhanda. The old claim that the definitive source was missing verses has been removed; see [issue #14](https://github.com/sanatan-learnings/hanuman-gpt/issues/14).

Regenerate and validate without generating pages or calling external APIs:

```bash
./venv/bin/python scripts/parse-sundar-kaand.py
./venv/bin/python -m unittest discover -s tests -p 'test_*.py' -v
```

### sankat-mochan-hanumanashtak.yml
- **Source**: Traditional Sankat Mochan Hanumanashtak
- **Total verses**: 8
  - 8 padas (`pada-01` to `pada-08`)
- **Description**: Eight devotional verses (padas) for removing obstacles, attributed to Goswami Tulsidas

### hanuman-stuti.yml
- **Definitive input**: [selected Sanskrit Documents text](../sources/hanuman-stuti.txt).
- **Structure**: Four two-line shlokas (`shloka-01`–`shloka-04`), with printed Devanagari numbers retained in the text and `source_number`. Inclusive `source_lines` link each entry to its unchanged source.
- **Non-verse material**: The source title and closing `॥ ॐ तत्सत् ॥` are recorded in `_meta.nonverse`, outside the four-entry sequence. The marked source metadata is excluded by the shared reader.
- **Reading**: All four entries have reviewed English/Hindi text-only pages. Transliteration and Roman word glosses are derived using the collection's `iso15919` setting.
- **Regeneration**: `./venv/bin/python scripts/parse-hanuman-stuti.py`; the parser rejects unclassified material or numbering errors before writing output.

## Creating New Collections

Use `TEMPLATE.yml` as a starting point for new collections. Follow these guidelines:

1. **Naming**: Use hyphens for verse IDs (e.g., `chaupai-01`, NOT `chaupai_01`)
2. **Sequence**: List ALL verses in reading order in `_meta.sequence`
3. **Format**: Use direct key-value structure (see template)
4. **Consistency**: Match the format of existing collections

## Usage

### Reading Verse Data

```python
import yaml

# Load collection
with open('data/verses/hanuman-chalisa.yml', 'r', encoding='utf-8') as f:
    data = yaml.safe_load(f)

# Access metadata
collection = data['_meta']['collection']
sequence = data['_meta']['sequence']

# Access verse text
verse_text = data['chaupai-01']['devanagari']

# Iterate through all verses in order
for verse_id in sequence:
    print(f"{verse_id}: {data[verse_id]['devanagari']}")
```

### Using with SDK

The `verse-generate` command automatically reads from these files:

```bash
# Generate verse with auto-inferred ID from sequence
./venv/bin/verse-generate \
  --collection hanuman-chalisa \
  --verse doha-01 \
  --regenerate-content
```

The SDK uses:
- `_meta.sequence` to determine verse order and numbering
- Verse IDs from the sequence to create properly named files
- Devanagari text as the canonical source for all generated content

## File Structure

```
data/verses/
├── README.md                           # This file
├── TEMPLATE.yml                        # Template for new collections
├── hanuman-chalisa.yml                 # Hanuman Chalisa (43 verses)
├── sundar-kaand.yml                    # Sundar Kaand (598 entries)
└── sankat-mochan-hanumanashtak.yml     # Sankat Mochan (8 verses)
```

## Notes

- These files are the **single source of truth** for all verse text
- All verse markdown files in `_verses/` are generated from these canonical files
- When regenerating verses, always use `--regenerate-content` flag to pull from these files
- Changes to Devanagari text should be made here, not in individual verse markdown files

### hanuman-kavacham.yml

Seventeen `shloka-01`–`shloka-17` entries parsed by
[`parse-hanuman-kavacham.py`](../../scripts/parse-hanuman-kavacham.py) from the
[selected source](../sources/hanuman-kavacham.txt). The four-line openings,
three-line verse 16 and four-line closing verse retain their printed boundaries.
Original ASCII numbers and inclusive source line ranges are recorded separately
from the global reading position. The opening viniyoga and closing colophon are
`_meta.nonverse` entries; neither adds a numbered verse. Unusual source readings
in verses 10 and 17 are preserved and qualified in the explanations.

### hanumat-pancharatnam.yml

Six `shloka-01`–`shloka-06` entries parsed from the selected
[source](../sources/hanumat-pancharatnam.txt) by
[`parse-hanumat-pancharatnam.py`](../../scripts/parse-hanumat-pancharatnam.py).
Entries 1–5 have `section: principal`; entry 6 is a four-line `phalashruti`
(concluding statement of the fruit of recitation). The title and colophon are
separate `_meta.nonverse` entries. Original wording, Devanagari numbers,
punctuation and inclusive source line references are retained.

### panchmukhi-hanuman-kavacham.yml
- Canonical source for the 21-verse text-only collection added under #108.
- Main sequence: `shloka-01` through `shloka-21`, preserving printed Devanagari numbers.
- `_meta.supporting_sections` preserves dialogue verses `dialogue-01` through `dialogue-28`, invocations, speakers, ritual/mantra sections and colophon.
- `_meta.source_sequence` interleaves main and supporting records in source order. Every nonempty body line is accounted for once.
- The main sequence has reviewed English/Hindi pages and matching OpenAI/Hugging Face entries. Supporting sections are Sanskrit reference material, outside that publication sequence. Images and audio are deferred.
