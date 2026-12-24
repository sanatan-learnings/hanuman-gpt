"""Collection-wide reader spelling and correction audit checks."""
import json
from pathlib import Path
import re
import unittest
import yaml

ROOT = Path(__file__).resolve().parents[1]


def page(verse_id):
    return yaml.safe_load((ROOT / '_verses/sundar-kaand' / f'{verse_id}.md')
                          .read_text().split('---', 2)[1])


class SundarKaandTransliterationTests(unittest.TestCase):
    def test_reading_fields_distinguish_ch_and_chh_across_collection(self):
        for path in (ROOT / '_verses/sundar-kaand').glob('*.md'):
            data = page(path.stem)
            fields = [('verse', data['devanagari'], data['transliteration'])]
            for name, key in [('word_meanings', 'roman'), ('phonetic_notes', 'phonetic')]:
                fields += [(name, item['word'], item[key]) for item in data[name] if key in item]
            for name, source, roman in fields:
                with self.subTest(verse=path.stem, field=name, source=source):
                    self.assertNotRegex(roman, r'c(?!h)|ṣ(?!h)|~')
                    expected = ['chh' if c == 'छ' else 'ch' for c in re.findall('[चछ]', source)]
                    self.assertEqual(re.findall('chh|ch', roman.lower()), expected)

    def test_requested_examples_and_adjacent_vowels(self):
        examples = {'chaupai-31': ['chaḍhi', 'biseṣhī', 'laṅkā'],
                    'chaupai-32': ['utaṅga', 'chahu'],
                    'chhanda-01': ['cha-uhaṭṭa'],
                    'chhanda-03': ['kachhu', 'rachchhahī̃'],
                    'doha-03': ['pa-isāra'], 'chaupai-23': ['parichhāhī̃']}
        for verse_id, forms in examples.items():
            for form in forms:
                self.assertIn(form, page(verse_id)['transliteration'])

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
