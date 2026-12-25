"""Source fidelity, publication and review contracts for the 17-verse Kavacham."""
import importlib.util
import json
from pathlib import Path
import re
import sys
import tempfile
import unicodedata
import unittest

from indic_transliteration import sanscript
import yaml

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
spec = importlib.util.spec_from_file_location('kavacham_parser', ROOT / 'scripts/parse-hanuman-kavacham.py')
parser = importlib.util.module_from_spec(spec)
spec.loader.exec_module(parser)
EVIDENCE = ROOT / 'docs/evidence/hanuman-kavacham-text'


def words(text):
    return set(re.sub(r'[।॥|.,;:!?\d–—()\[\]{}]+', ' ', text).split())


def edits(before, after, path=()):
    if isinstance(before, dict):
        return [change for k in before for change in edits(before[k], after[k], (*path, k))]
    if isinstance(before, list):
        if len(before) != len(after):
            raise AssertionError('List entries were added or removed')
        return [change for i, value in enumerate(before) for change in edits(value, after[i], (*path, i))]
    return [] if before == after else [{'field': '.'.join(map(str, path)), 'before': before, 'after': after}]


class HanumanKavachamTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.source = parser.SOURCE.read_text()
        cls.canonical = parser.parse_text(cls.source)
        cls.ids = cls.canonical['_meta']['sequence']

    def page(self, vid):
        return yaml.safe_load((ROOT / '_verses/hanuman-kavacham' / f'{vid}.md').read_text().split('---', 2)[1])

    def test_source_is_fully_accounted_for_without_silent_corrections(self):
        self.assertEqual(self.ids, [f'shloka-{n:02d}' for n in range(1, 18)])
        source = self.source.splitlines()
        claimed = []
        for entry in [*(self.canonical[vid] for vid in self.ids), *self.canonical['_meta']['nonverse']]:
            start, end = entry['source_lines']
            self.assertEqual('\n'.join(source[start - 1:end]), entry.get('devanagari', entry.get('text')))
            claimed.extend(range(start, end + 1))
        expected = [n for n, text in parser.source_lines(self.source) if text.strip()]
        self.assertEqual(sorted(claimed), expected)
        self.assertIn('करावक्ष जयी', self.canonical['shloka-10']['devanagari'])
        self.assertIn('भविष्यद्र्बह्मा', self.canonical['shloka-10']['devanagari'])
        self.assertIn('वशग तदीय', self.canonical['shloka-17']['devanagari'])
        self.assertEqual(self.canonical, yaml.safe_load(parser.OUTPUT.read_text()))

    def test_unclassified_material_and_numbering_errors_fail_without_overwriting(self):
        for text in [self.source + '\nunknown material\n',
                     self.source.replace('नमामि तं प्राञ्जलिराञ्जनेयम् ॥ 1', 'English commentary ॥ 1'),
                     self.source.replace('उल्लङ्घ्य सिन्धोस्सलिलं सलीलं', 'English commentary ।'),
                     self.source.replace('उल्लङ्घ्य सिन्धोस्सलिलं सलीलं', 'उल्लङ्घ्य English commentary'),
                     self.source.replace('नमामि तं प्राञ्जलिराञ्जनेयम् ॥ 1', '॥ 1'),
                     self.source.replace('उल्लङ्घ्य सिन्धोस्सलिलं सलीलं', 'उल्लङ्घ्य 123'),
                     self.source.replace('॥ 2', '॥ 3'),
                     self.source.replace('स्थिरां सुकीर्तिमारोग्यं लभते शाश्वतं सुखम् ॥ 16', ''),
                     self.source.replace('पादौ वायुसुतः', 'unclassified line\nपादौ वायुसुतः'),
                     self.source.replace(parser.CLOSING, ''),
                     self.source.replace('--- END SOURCE METADATA ---', '')]:
            with self.subTest(text=text[-60:]):
                with tempfile.TemporaryDirectory() as directory:
                    source, output = Path(directory) / 'source.txt', Path(directory) / 'verses.yml'
                    source.write_text(text)
                    output.write_text('previous valid output')
                    with self.assertRaises(ValueError):
                        parser.parse_hanuman_kavacham(source, output)
                    self.assertEqual(output.read_text(), 'previous valid output')

    def test_all_pages_preserve_source_and_have_complete_bilingual_text(self):
        for vid in self.ids:
            page = self.page(vid)
            self.assertEqual(page['devanagari'], self.canonical[vid]['devanagari'])
            self.assertEqual(page['source_lines'], self.canonical[vid]['source_lines'])
            self.assertEqual(page['source_number'], self.canonical[vid]['source_number'])
            for field in ['literal_translation', 'interpretive_meaning', 'story']:
                self.assertTrue(page[field]['en'].strip())
                self.assertRegex(page[field]['hi'], r'[\u0900-\u097f]')
            for value in page['practical_application'].values():
                self.assertTrue(value['en'].strip())
                self.assertRegex(value['hi'], r'[\u0900-\u097f]')
            target = words(page['devanagari'])
            for field in ['word_meanings', 'phonetic_notes']:
                self.assertEqual(set().union(*(words(x['word']) for x in page[field])), target)
            self.assertEqual(page['translation']['en'], page['literal_translation']['en'])

    def test_transliteration_is_derived_from_exact_source_words(self):
        def expected(text):
            return unicodedata.normalize('NFC', sanscript.transliterate(text, sanscript.DEVANAGARI, sanscript.ISO))
        for vid in self.ids:
            page = self.page(vid)
            self.assertEqual(page['transliteration'], ' '.join(expected(page['devanagari']).split()))
            for item in page['word_meanings']:
                self.assertEqual(item['roman'], expected(item['word']))

    def test_navigation_and_text_only_collection_registration(self):
        config = yaml.safe_load((ROOT / '_data/collections.yml').read_text())['hanuman-kavacham']
        self.assertTrue(config['enabled'])
        self.assertTrue(config['text_only'])
        self.assertEqual(config['canonical_entries'], 17)
        self.assertEqual(config['verse_label_hi'], 'श्लोक')
        for i, vid in enumerate(self.ids):
            page = self.page(vid)
            self.assertEqual(page['verse_number'], i + 1)
            self.assertEqual(page['verse_type'], 'shloka')
            self.assertEqual(page['permalink'], f'/hanuman-kavacham/{vid}/')
            self.assertEqual(page['previous_verse'], f'/hanuman-kavacham/{self.ids[i - 1]}/' if i else '/hanuman-kavacham/')
            self.assertEqual(page['next_verse'], f'/hanuman-kavacham/{self.ids[i + 1]}/' if i < 16 else '/hanuman-kavacham/')
            self.assertIs(page['audio_available'], False)
            self.assertFalse(page.get('image'))
            self.assertEqual(page['generation']['model'], 'gpt-6.2-sol')
        index = (ROOT / 'hanuman-kavacham/index.html').read_text()
        self.assertNotIn('Generate Book', index)
        self.assertNotIn('<audio', index)

    def test_uncertain_readings_and_cross_verse_continuity_are_explicit(self):
        tenth, last = self.page('shloka-10'), self.page('shloka-17')
        self.assertIn('Probable sense', tenth['literal_translation']['en'])
        self.assertIn('संभावित', tenth['literal_translation']['hi'])
        self.assertIn('provisional', last['literal_translation']['en'])
        self.assertIn('निश्चित अनुवाद नहीं', last['literal_translation']['hi'])
        index = (ROOT / 'hanuman-kavacham/index.html').read_text()
        self.assertIn('shloka 15 continues into 16', index)
        self.assertEqual(yaml.safe_load(index.split('---', 2)[1])['source_nonverse'],
                         self.canonical['_meta']['nonverse'])
        self.assertEqual([x['kind'] for x in self.canonical['_meta']['nonverse']],
                         ['viniyoga', 'colophon'])

    def test_editorial_changes_are_audited_against_unmodified_drafts(self):
        actual = []
        for vid in self.ids:
            original = json.loads((EVIDENCE / f'{vid}.generated.json').read_text())
            actual.extend({'verse_id': vid, **change} for change in edits(original, self.page(vid)))
        recorded = json.loads((EVIDENCE / 'publication-edits.json').read_text())['changes']
        expected = [{key: c[key] for key in ['verse_id', 'field', 'before', 'after']} for c in recorded]
        order = lambda item: (item['verse_id'], item['field'])
        self.assertEqual(sorted(actual, key=order), sorted(expected, key=order))


if __name__ == '__main__':
    unittest.main()
