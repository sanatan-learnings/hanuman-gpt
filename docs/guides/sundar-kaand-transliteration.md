# Sundar Kaand ISO 15919 transliteration

All 45 currently published entries use ISO 15919 for their `transliteration`
and word-meaning `roman` fields. These are derived directly from each page's
Devanagari using `indic-transliteration==2.3.117`, `sanscript.ISO`, and NFC Unicode
normalization. No custom Awadhi transliteration profile or letter mapping is used.

| Devanagari | ISO 15919 |
| --- | --- |
| चढि | caḍhi |
| बिसेषी | bisēṣī |
| उतंग | utaṁga |
| चहु | cahu |
| चउहट्ट | ca:uhaṭṭa |
| पइसार | pa:isāra |

The library defaults retain written anusvara as ṁ and candrabindu as m̐;
ē/ō represent long e/o, r̥ represents ऋ, and colons distinguish adjacent vowels.
No modern Hindi schwa deletion or optional contextual-nasal replacement is
applied. Dandas remain; Devanagari numerals are represented by Latin digits.
Full verse whitespace is flattened to one line.

Pronunciation notes are separate reading guidance. They may use `ch` for the
sound of च, syllable separators and vowel tildes, rather than duplicating the
letter-for-letter transliteration. Their earlier pronunciation corrections
remain, including `parichhāhī̃` for परिछाहीं. These notes require Awadhi editorial
review; standard transliteration does not certify recitation or meaning.

Every changed field relative to the pre-PR pages is recorded in
`docs/evidence/sundar-kaand-transliteration-changes.json`. Original model snapshots
remain unchanged and the pilot publication audit records subsequent changes.
Devanagari, translations, commentary, navigation and media remain unchanged.
Inline Roman quotations inside commentary have not been migrated, and existing
search vectors and index payloads have not been regenerated in this spelling PR.

## Future generation

The collection registry selects `transliteration_scheme: iso15919`. SDK PR
[#160](https://github.com/sanatan-learnings/sanatan-verse-sdk/pull/160) adds this
setting; upgrade to its released SDK version before generating more entries.
An older SDK may ignore the setting, so it is not sufficient on its own.

Collection-wide CI compares **every page** and every structured Roman word gloss
with conversion from its Devanagari using the pinned library. New pages are
included automatically; mismatches fail. The SDK integration will derive the
same fields before saving. Keep the CI check required for merging.

Offline verification (no inference requests):

```bash
./venv/bin/python -m pip install indic-transliteration==2.3.117
./venv/bin/python -m unittest discover -s tests -p 'test_*.py'
```

References: [ISO 15919:2001](https://www.iso.org/standard/28333.html) and
[indic-transliteration](https://github.com/indic-transliteration/indic_transliteration_py).
