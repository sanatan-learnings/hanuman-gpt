# Hanuman Aarti text collection (#116)

## Selected text

The [Chinmaya Mission Columbus PDF](https://chinmayamissioncolumbus.org/wp-content/uploads/2021/05/Hanuman-Arati.pdf)
is the selected transcription reference. All three printed pages were visually
checked; PDF extraction garbles some vowels and is not the canonical input.
[The source](../../data/sources/hanuman-aarti.txt) records the PDF checksum,
provenance and original Hindi only. No modern English translation, Roman line,
layout, recording or image is imported.

The traditional prayer has an older print history; the
[bibliographic comparison](https://pujadeep.com/prayers/aarti-kije-hanuman-lala-ki/)
identifies 1900 and 1913 editions, including
[the 1900 collection](https://archive.org/details/in.ernet.dli.2015.539600).
Those editions are contextual references, not alternative text spliced into this
one. The selected PDF gives no author; use **Traditional**, without asserting
historically established Tulsidas or Ramanand authorship. Reuse covers only the
underlying traditional text; no reuse license for modern translations is assumed.
All English/Hindi explanations are independently written reading aids.

- Twelve printed couplets become `pada-01`–`pada-12`. Page 1 has 1–5, page 2 has
  6–11, and page 3 has 12. The printed title remains nonverse material.
- The first couplet is the familiar opening refrain; the PDF prints it once.
  Canonical data records this role without inserting unprinted repetitions.
- Retain joined forms (`कलाकी`, `संतनके`, `सियारामजीके`), hyphens, differing
  `आरती`/`आरति` spellings and bare closing numbers. No additional signature verse
  is imported from other versions.
- `बीरा` is read as an entrusted charge/pledge, comparable to `बीड़ा`; do not
  silently replace the text or translate it as a new “O brave one” address.
- `संतनके प्रभु` admits more than one devotional reading; preserve the alternate
  syntax as Hanuman Ji helping the saints' Lord Shri Ram, not an unexplained
  switch of subject to Shri Ram helping others.
- `कोट` is a fort; `खाई` is a moat. `सकारे` is read as early morning. The compact
  `जम-कारे` is provisionally read as Yama's bonds/confinement, without changing it.
- Ahiravan belongs to later Ramayana traditions; do not claim the episode occurs
  in Valmiki or supply five lamps/five faces absent from this couplet.
- Preserve the devotional claims in literal translations while distinguishing
  interpretation and contemporary practice. Do not promise cures or spiritual outcomes.

## Generation and review

SDK 0.103.0 supplied the prompt/parser with the retained `gpt-6.2-sol` Responses
profile (low reasoning; 8192 output-token cap). Verses 1, 4 and 8 formed the pilot
before nine further requests. Assistant review covered all source words,
translations, explanations and contexts; independent scholarly or pronunciation
certification is not claimed. Missing English context in parsed drafts was
supplied and lengthy context shortened; one alternate reading of verse 3 was
corrected. [Evidence](../evidence/hanuman-aarti-text/README.md) preserves drafts,
request metadata and field-level publication edits.

ISO 15919 is derived from the unchanged source and exact tokens. It represents
printed spelling, not a phonetic performance. Pronunciation coaching is omitted.
The collection is `text_only`; no images, audio controls or book option are exposed.

Both enabled indexes add twelve English and twelve Hindi documents using their
existing matching models: OpenAI `text-embedding-3-small` (1536 dimensions) and
`sentence-transformers/paraphrase-multilingual-mpnet-base-v2` (768 dimensions).
The pinned local HF revision is `4328cf26390c98c5e3c738b4460a05b95f4911f5`.
Existing collection payloads must remain unchanged. Coverage, compatibility and
retrieval evidence belong beside the publication edits.

## Checks

```bash
./venv/bin/python scripts/parse-hanuman-aarti.py
./venv/bin/python -m unittest discover -s tests -p 'test_*.py' -v
./venv/bin/python scripts/check-embedding-coverage.py --provider openai --provider huggingface
node --test tests/*.test.mjs
bundle exec jekyll build
./venv/bin/python scripts/check-agentic-content.py --site _site
```

Check reading order and opening-refrain labeling, exact original text, language
switching, homepage/Library cards, alias search, hidden media and book exclusion
at desktop and narrow mobile widths. Verify retrieval returns valid published
citation URLs; index coverage alone does not prove retrieval quality.
