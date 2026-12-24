"""Collection-wide ISO 15919 conformance and correction audit checks."""
import json
from pathlib import Path
import unittest
import yaml

ROOT = Path(__file__).resolve().parents[1]


def page(verse_id):
    return yaml.safe_load((ROOT / '_verses/sundar-kaand' / f'{verse_id}.md')
                          .read_text().split('---', 2)[1])


class SundarKaandTransliterationTests(unittest.TestCase):
    def test_all_reading_fields_match_standard_library(self):
        from indic_transliteration import sanscript
        import unicodedata

        def expected(source):
            return unicodedata.normalize('NFC', sanscript.transliterate(
                source, sanscript.DEVANAGARI, sanscript.ISO))

        for path in (ROOT / '_verses/sundar-kaand').glob('*.md'):
            data = page(path.stem)
            with self.subTest(verse=path.stem):
                self.assertEqual(data['transliteration'],
                                 ' '.join(expected(data['devanagari']).split()))
                for item in data['word_meanings']:
                    self.assertEqual(item['roman'], expected(item['word']))

    def test_standard_reference_examples_and_collection_setting(self):
        registry = yaml.safe_load((ROOT / '_data/collections.yml').read_text())
        self.assertEqual(registry['sundar-kaand']['transliteration_scheme'], 'iso15919')
        examples = {'chaupai-31': ['caḍhi', 'bisēṣī', 'laṁkā'],
                    'chaupai-32': ['utaṁga', 'cahu'],
                    'chhanda-01': ['ca:uhaṭṭa'], 'doha-03': ['pa:isāra']}
        for verse_id, forms in examples.items():
            for form in forms:
                self.assertIn(form, page(verse_id)['transliteration'])
        # Pronunciation stays separate from scholarly spelling.
        notes = {n['word']: n['phonetic'] for n in page('chaupai-31')['phonetic_notes']}
        self.assertEqual(notes['चढि'], 'cha-ḍhi')

    def test_correction_audit_matches_published_fields(self):
        changes = json.loads((ROOT / 'docs/evidence/sundar-kaand-transliteration-changes.json').read_text())['changes']
        seen = set()
        for change in changes:
            key = (change['verse_id'], change['field'])
            self.assertNotIn(key, seen)
            seen.add(key)
            value = page(change['verse_id'])
            parts = change['field'].split('.')
            self.assertIn(parts[0], ['transliteration', 'phonetic_notes', 'word_meanings'])
            if len(parts) > 1:
                self.assertIn(parts[-1], ['phonetic', 'roman'])
            for part in parts:
                value = value[int(part)] if isinstance(value, list) else value[part]
            self.assertEqual(value, change['after'])
            self.assertNotEqual(change['before'], change['after'])
