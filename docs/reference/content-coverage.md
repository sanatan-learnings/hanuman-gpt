# Published content coverage

Repository audit: 2026-12-26. Counts describe the checked-in publication state,
not a claim that all translations, stories or source references have been reviewed
to the same depth, nor that every tradition uses the same verse boundaries.

## Scripture pages and media

| Collection | Pages / canonical entries | Referenced images tracked | Full + slow audio pairs tracked |
| --- | ---: | ---: | ---: |
| Hanuman Chalisa | 43 / 43 | 43 | 43 |
| Sundar Kaand | 45 / 598 | 35 | 35 |
| Bajrang Baan | 59 / 59 | 59 | 59 |
| Hanuman Bahuk | 44 / 44 | 44 | 21 |
| Sankat Mochan Hanumanashtak | 8 / 8 | 8 | 8 |
| Hanuman Kavacham | 17 / 17 | 0 | 0 |
| Hanuman Stuti | 4 / 4 | 0 | 0 |
| Hanumat Pancharatnam | 6 / 6 | 0 | 0 |
| Panchmukhi Hanuman Kavacham | 21 / 21 | 0 | 0 |

For each enabled collection, published page IDs match a subset of its canonical
sequence, with no extra IDs. Sundar Kaand has 553 unpublished canonical entries;
the other listed collections have pages for every ID in their selected sequence.
That verifies ID coverage, not textual accuracy or complete explanations.

Sundar Kaand uses the 598 entries parsed from the saved Wikipedia snapshot. An
entry can be a stanza or part of a printed doha; this is not a claim of 598 printed
verse numbers. See [canonical numbering and provenance](../../data/verses/README.md#sundar-kaandyml).
The ten latest published entries deliberately set `audio_available: false` and
have no image reference. Hanuman Bahuk has audio pairs for only 21 pages, although
the verse template currently exposes audio controls on all 44. Correcting those
controls or generating missing media is outside this documentation change.

These media counts check tracked paths, not playback, image quality or deployed
availability. Hanuman Stuti is enabled with four reviewed text-only shlokas;
all four set `audio_available: false` and have no image reference. Its source
title and closing formula are retained separately from the verse sequence.
Hanuman Kavacham has seventeen text-only shlokas, also without image references or audio
controls. Its opening viniyoga and closing colophon are separate from the verse sequence.
Hanumat Pancharatnam has six text-only pages: five principal verses and a sixth
concluding phalashruti, with a separate title and colophon.
Panchmukhi Hanuman Kavacham adds 21 reviewed text-only pages under #108
(2026-12-28). The 28-verse introductory dialogue and ritual passages are preserved
separately as Sanskrit reference material, not additional translated pages.
Existing media counts above retain the 2026-12-26 audit; no new media is added.

## Learn and guidance

Learn provides shared foundations and a Hanuman Chalisa reading path. Chapter
prose is English-only, with a Hindi availability notice. Chapter status in the
[import manifest](../../_data/chalisa-learning.json) distinguishes published
material from the planned *Living the Chalisa* chapter. See the
[Learn guide](../guides/chalisa-learning.md) for attribution and source ownership.

Ask Hanuman and search use published content rather than the entire unpublished
canonical sequence. Model/index selection and readiness are documented in the
[model decisions](model-decisions.md) and [embedding guide](../guides/embedding-provider-switching.md).
A successful request does not establish grounded or accurate guidance.

## Recheck after publication

1. Read enabled collections from [`_data/collections.yml`](../../_data/collections.yml).
2. Compare the IDs of published `layout: verse` pages under `_verses/<collection>/`
   with `_meta.sequence` in `data/verses/<collection>.yml` (or `.yaml`). Exclude
   README files, drafts and unpublished pages; report missing and extra IDs.
3. For each page, check its `image` reference against `git ls-files`. For audio,
   check `audio/<collection>/<page-id>-full.mp3` and `-slow.mp3`, and whether
   `audio_available` disables the controls. Sparse checkouts can omit files on disk
   that remain tracked, so filesystem absence alone is not evidence of missing media.
4. Build and follow the [publication checks](../guides/validation.md#publishing-verse-changes).
   Use the built [content catalog](https://hanumanji.ai/content/) for published
   inventories; review text and media separately from counting entries.
5. Update this audit and the README when the publication state changes.
