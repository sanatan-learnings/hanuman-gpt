# Sundar Kaand reader-friendly Roman spelling

All 45 currently published Sundar Kaand entries use the same reader-facing
convention in `transliteration`, word-meaning `roman`, and pronunciation
`phonetic` fields. This is a reading aid, not strict IAST or an IPA transcription.

| Devanagari | Roman spelling | Example |
| --- | --- | --- |
| च | ch | चढि → chaḍhi; चहु → chahu |
| छ | chh | कछु → kachhu; परिछाहीं → parichhāhī̃ |
| ष | ṣh | बिसेषी → biseṣhī |
| Nasal before क/ख/ग/घ | ṅ (dot above) | उतंग → utaṅga; लंका → laṅkā |
| Nasal before dental consonants | n | सुंदरायतना → sundarāyatanā |
| Nasalized Awadhi vowels | tilde on vowel | नहीं → nahī̃; चहुँ → chahũ |

Keep चउहट्ट as `cha-uhaṭṭa` and पइसार as `pa-isāra`, distinguishing
adjacent vowels from a single au/ai vowel. Pronunciation syllable separators
may remain. Sanskrit shlokas retain anusvara `ṃ` where it is not resolved to
a following consonant. Existing ś, long-vowel marks and retroflex marks remain.
This pass does not decide Awadhi schwa deletion or standardize every syllable
boundary; those require a separate pronunciation review.

Canonical Devanagari, translations, commentary, navigation, images and audio
are unchanged. Older inline Roman quotations inside English commentary are
outside these structured reading fields. No model requests are needed.

Every changed field is recorded in
`docs/evidence/sundar-kaand-transliteration-changes.json`. The original generated
model snapshots remain unchanged; the pilot publication edit log includes the
subsequent spelling corrections. Future generated entries should follow this
convention and pass the collection-wide checks before publication.
