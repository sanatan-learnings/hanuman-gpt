"""Check source boundaries and exact publication of the selected salutation text."""
import importlib.util
from pathlib import Path
import sys
import unittest

import yaml

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
SPEC = importlib.util.spec_from_file_location('vandana_parser', ROOT / 'scripts/parse-hanumat-vandana.py')
parser = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(parser)


class HanumatVandanaTests(unittest.TestCase):
    def test_preserves_selected_source_and_reading_order(self):
        source = parser.SOURCE.read_text()
        canonical = parser.parse_text(source)
        self.assertEqual(yaml.safe_load(parser.OUTPUT.read_text()), canonical)
        ids = canonical['_meta']['sequence']
        self.assertEqual(ids, [f'shloka-{position:02d}' for position in range(1, 8)])
        lines = source.splitlines()
        for index, verse_id in enumerate(ids):
            with self.subTest(verse_id=verse_id):
                record = canonical[verse_id]
                start, end = record['source_lines']
                file = ROOT / '_verses/hanumat-vandana' / f'{verse_id}.md'
                page = yaml.safe_load(file.read_text().split('---', 2)[1])
                self.assertEqual(page['devanagari'], '\n'.join(lines[start-1:end]))
                self.assertEqual(page['source_number'], record['source_number'])
                self.assertEqual(page['next_verse'], f'/hanumat-vandana/{ids[index+1]}/' if index < 6 else '/hanumat-vandana/')
                self.assertFalse(page['audio_available'])
                for field in ['literal_translation', 'interpretive_meaning', 'story']:
                    self.assertTrue(all(page[field][language].strip() for language in ['en', 'hi']))

    def test_rejects_missing_or_duplicated_verses(self):
        source = parser.SOURCE.read_text()
        for invalid in [source.replace('॥ ५॥', '॥ ४॥'), source.rsplit('\n\n', 1)[0]]:
            with self.subTest(end=invalid[-30:]), self.assertRaises(ValueError):
                parser.parse_text(invalid)
