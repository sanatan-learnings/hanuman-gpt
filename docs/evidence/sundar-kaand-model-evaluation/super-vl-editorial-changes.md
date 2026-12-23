# Super VL: generated draft versus assistant-edited draft

Target: `chaupai-31`, canonical sequence position 36. These are local editorial changes, not a new model generation. Neither snapshot is a published verse page.

**Exact scope: 9 text-field edits and 4 media/provenance changes.** The changes include pronoun/wording corrections and a Hindi paragraph rewrite, in addition to the spelling and language fixes mentioned in the initial summary.

Snapshots: [generated](super-vl.generated.json) · [assistant-edited](super-vl.reviewed.json) · [complete machine-readable diff](super-vl-editorial.diff)

## Text edits

### `transliteration`

Restore long ī in देखी and the actual Awadhi spelling बिसेषी; also normalize verse punctuation. Punctuation normalization is formatting, not a semantic correction.

**Before**

> giri para caḍhi laṅkā tehiṃ dekhi | kahi na jāi ati durga viśeśī ||

**After**

> giri para caḍhi laṅkā tehiṃ dekhī । kahi na jāi ati durga biseṣī ॥

### `phonetic_notes[11].phonetic`

Keep pronunciation tied to the written word बिसेषी instead of substituting a Sanskritized form.

**Before**

> vi-śe-śī

**After**

> bi-se-ṣī

### `word_meanings[4].meaning.en`

Treat तेहिं as the agent pronoun referring to Hanuman in this construction.

**Before**

> there/thereupon

**After**

> he / by him (Hanuman)

### `word_meanings[4].meaning.hi`

Align the Hindi gloss with the same agent-pronoun reading.

**Before**

> वहां/तब

**After**

> उन्होंने / उनके द्वारा (हनुमानजी ने)

### `word_meanings[5].roman`

Preserve the final long ī of देखी.

**Before**

> dekhi

**After**

> dekhī

### `word_meanings[11].roman`

Transliterate the supplied Awadhi word, rather than replacing its consonants with a Sanskritized equivalent.

**Before**

> viśeśī

**After**

> biseṣī

### `literal_translation.en`

Editorial clarity: remove the extra locative “there” and express the formidable fortress as beyond description. The raw draft already captured the main meaning.

**Before**

> Climbing upon the mountain, he saw Lanka there; it cannot be described in words, it is an exceedingly special fort.

**After**

> Climbing the mountain, he saw Lanka—an extraordinary, formidable fortress beyond description.

### `literal_translation.hi`

Editorial clarity and respectful naming: make the agent explicit and improve the Hindi description of the fortifications.

**Before**

> पर्वत पर चढ़कर उसने वहां लंका देखी; इसे शब्दों में नहीं कहा जा सकता, यह अत्यंत विशेष दुर्ग है।

**After**

> पर्वत पर चढ़कर हनुमानजी ने लंका देखी। उसकी अत्यंत दुर्गम और अद्भुत किलेबंदी का वर्णन नहीं किया जा सकता।

### `story.hi`

Remove the Spanish word fortificaciones and rewrite the paragraph in more natural Hindi while retaining the mountain-viewpoint and neighboring-verse context.

**Before**

> सुंदर काण्ड में, हनुमान समुद्र पार करके लंका के निकट पहुंच चुके हैं। एक पर्वत पर चढ़कर वे पहली बार लंका नगर को देखते हैं। पड़ोसी पंक्तियाँ विशाल पर्वत और प्रभु की महिमा के माध्यम से हनुमान के निडर दृष्टिकोण का वर्णन करती हैं, जबकि बाद की पंक्तियाँ लंका की स्वर्णिम fortificaciones और शानदार वास्तुकला का वर्णन करती हैं। यह पंक्ति हनुमान और राक्षस राज्य की राजधानी के बीच दृश्य सामना के क्षण को चिह्नित करती है।

**After**

> सुंदरकांड में हनुमानजी समुद्र पार करके लंका के निकट पहुँच चुके हैं। एक पर्वत पर चढ़कर वे लंका नगर को देखते हैं। इससे पहले की चौपाइयों में विशाल पर्वत और प्रभु की कृपा से हनुमानजी के निर्भय होने का वर्णन है। आगे की पंक्तियाँ लंका की सोने की किलेबंदी और भव्य भवनों का वर्णन करती हैं। यह चौपाई पर्वत से दुर्गम लंका के दर्शन का क्षण प्रस्तुत करती है।

## Media and provenance changes

These prepare a text-only draft and record its origin; they are separate from model language quality.

### `image`

Removed the reference to an image that was not generated:

```json
"/images/sundar-kaand/modern-minimalist/chaupai-31.png"
```

### `audio_available`

Added:

```json
false
```

### `source_lines`

Added:

```json
[
  57,
  57
]
```

### `generation`

Added:

```json
{
  "provider": "nvidia-build",
  "model": "nvidia/nemotron-3.5-super-vl-120b-a12b",
  "sdk_source_commit": "748898e",
  "sdk_status": "unreleased checkout for evaluation only",
  "review_status": "assistant-edited draft; not published"
}
```

## Verified unchanged

- Canonical Devanagari text, checked against `data/verses/sundar-kaand.yml`.
- English and Hindi titles.
- English story/context.
- English and Hindi interpretive explanations.
- English and Hindi practical applications.
- Page identity and navigation.

The assistant-edited draft is a review artifact. It does not establish collection-wide model quality or constitute publication approval.
