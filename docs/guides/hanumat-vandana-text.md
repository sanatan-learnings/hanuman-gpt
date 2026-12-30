# Hanumat Vandana source and review

Issue #117 uses the seven-verse Śrī Hanumat Pranama section of Śrī
Rāmanāmasaṅkīrtanam, pinned to [Sanskrit Wikisource revision 338573](https://sa.wikisource.org/w/index.php?title=श्रीरामनामसंकीर्तनम्&oldid=338573).
The source is credited to Sanskrit Wikisource contributors under
[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
Blank lines were added between verses. The original words and printed numbering
are preserved. The source heading is retained as nonverse material.
The surrounding Rama salutations and the compilation’s colophon fall outside
the selection. The site uses Hanumat Vandana as the browsing title.

The longer [Sanskrit Documents Hanumadvandanam](https://sanskritdocuments.org/doc_hanumaana/hanumadvandanam.html)
has a different sequence and publication terms. The site publishes the
Wikisource selection as a group of traditional salutations with no single
author attribution.

| Entry | Provenance and parallels |
| --- | --- |
| 1 | Compare [Sundar Kaand, opening shloka 3](../../_verses/sundar-kaand/shloka-03.md). The pinned Vandana names the distinguished messenger of Shri Ram and has a different word for the golden mountain. |
| 2–4 | Traditional salutations in the selected section. No individual authors are identified there. |
| 5 | The salutation ending in a bow appears in [Hanuman Kavacham, shloka 2](../../_verses/hanuman-kavacham/shloka-02.md). [Rama Raksha Stotra, verse 33](https://sa.wikisource.org/wiki/श्रीरामरक्षास्तोत्रम्) has a related reading that ends with taking refuge. |
| 6 | Traditional meditation verse in the selected section, with no individual authorship specified. |
| 7 | Also printed under Hanumat Pranama in the [Vedanta Society of Southern California’s Ram Nam Sankirtan](https://vedanta.org/2020/general-news/ram-nam-sankirtan/). |

The [four-verse Hanuman Stuti](hanuman-stuti-text.md) has a separate source
and focuses on the twelve names. The Vandana’s English and Hindi reading aids
were written and checked directly against the selected Sanskrit for this change.
The ISO 15919 transliteration is spelling based. The collection contains text
only and is excluded from the book generator.

Regenerate canonical YAML with
`./venv/bin/python scripts/parse-hanumat-vandana.py`. Both Guidance indexes use
the existing embedding models. See the [index evidence](../evidence/hanumat-vandana-text/embeddings.json).

The [retrieval probes](../evidence/hanumat-vandana-text/retrieval.json) cover the
full enabled indexes and the production selection and citation helpers. Each
provider placed the expected verse first for three of four probes. Both missed
the Hindi question about Parijata in the final selection. All 14 bilingual
Vandana source records passed citation verification. These checks cover retrieval
and citation resolution before live chat and reranking.
