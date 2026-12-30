"""Published-pilot source, navigation, media and editorial audit contracts."""
from collections import Counter
import json
from pathlib import Path
import re
import unittest

import yaml

ROOT = Path(__file__).resolve().parents[1]
EVIDENCE = ROOT / 'docs/evidence/sundar-kaand-model-evaluation/openai-comparison'


def load_page(verse_id):
    return yaml.safe_load((ROOT / '_verses/sundar-kaand' / f'{verse_id}.md')
                          .read_text(encoding='utf-8').split('---', 2)[1])


def source_words(text):
    return set(re.sub(r'[।॥|.,;:!?\d–—()\[\]{}]+', ' ', text).split())


def text_changes(before, after, path=()):
    if isinstance(before, dict):
        return [change for key in before
                for change in text_changes(before[key], after[key], (*path, key))]
    if isinstance(before, list):
        if len(before) != len(after):
            raise AssertionError('Word or phonetic entries were removed/added')
        return [change for i, value in enumerate(before)
                for change in text_changes(value, after[i], (*path, i))]
    return [] if before == after else [{'field': '.'.join(map(str, path)),
                                      'before': before, 'after': after}]


class SundarKaandTextPilotTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.canonical = yaml.safe_load((ROOT / 'data/verses/sundar-kaand.yml').read_text())
        cls.sequence = cls.canonical['_meta']['sequence']
        cls.ids = cls.sequence[35:45]

    def test_canonical_text_provenance_and_reachable_navigation(self):
        self.assertEqual(Counter(self.canonical[key]['verse_type'] for key in self.ids),
                         {'chaupai': 6, 'chhanda': 3, 'doha': 1})
        registry = yaml.safe_load((ROOT / '_data/collections.yml').read_text())
        self.assertEqual(registry['sundar-kaand']['canonical_entries'], len(self.sequence))
        self.assertEqual(load_page('chaupai-30')['next_verse'], '/sundar-kaand/chaupai-31/')
        for position, verse_id in enumerate(self.ids, 36):
            with self.subTest(verse=verse_id):
                page = load_page(verse_id)
                source = self.canonical[verse_id]
                self.assertEqual(page['devanagari'], source['devanagari'])
                self.assertEqual(page['verse_number'], position)
                self.assertEqual(page['verse_type'], source['verse_type'])
                self.assertEqual(page['permalink'], f'/sundar-kaand/{verse_id}/')
                for field in ('source_lines', 'source_number', 'source_section'):
                    self.assertEqual(page.get(field), source.get(field))
                self.assertEqual(page['previous_verse'],
                                 f'/sundar-kaand/{self.sequence[position - 2]}/')
                expected_next = (f'/sundar-kaand/{self.sequence[position]}/'
                                 if position < len(self.sequence) and (ROOT / '_verses/sundar-kaand' / f'{self.sequence[position]}.md').exists()
                                 else '/sundar-kaand/')
                self.assertEqual(page['next_verse'], expected_next)

    def test_complete_source_word_and_bilingual_text_contract(self):
        for verse_id in self.ids:
            with self.subTest(verse=verse_id):
                page = load_page(verse_id)
                target = source_words(self.canonical[verse_id]['devanagari'])
                for field in ('phonetic_notes', 'word_meanings'):
                    covered = set().union(*(source_words(x['word']) for x in page[field]))
                    self.assertEqual(covered, target, field)
                bilingual = [page[x] for x in ('literal_translation', 'interpretive_meaning', 'story')]
                bilingual += list(page['practical_application'].values())
                bilingual += [x['meaning'] for x in page['word_meanings']]
                for value in bilingual:
                    for language in ('en', 'hi'):
                        self.assertIsInstance(value[language], str)
                        self.assertTrue(value[language].strip())
                    self.assertRegex(value['hi'], r'[\u0900-\u097f]')
                for field in ('title_en', 'title_hi', 'meaning', 'transliteration'):
                    self.assertTrue(page[field].strip())
                self.assertNotIn('\n', page['transliteration'])

    def test_text_only_media_and_generation_provenance(self):
        for verse_id in self.ids:
            with self.subTest(verse=verse_id):
                page = load_page(verse_id)
                self.assertIs(page['audio_available'], False)
                for field in ('image', 'audio_full', 'audio_slow'):
                    self.assertFalse(page.get(field))
                self.assertEqual(page['generation']['provider'], 'openai')
                self.assertEqual(page['generation']['model'], 'gpt-6.2-sol')
                self.assertTrue((ROOT / page['generation']['evaluation']).is_file())

    def test_all_editorial_changes_are_recorded_separately_from_generated_output(self):
        recorded = json.loads((EVIDENCE / 'publication-edits.json').read_text())['changes']
        actual = []
        for verse_id in self.ids:
            original = json.loads((EVIDENCE / f'{verse_id}.generated.json').read_text())
            actual.extend({'verse_id': verse_id, **change}
                          for change in text_changes(original, load_page(verse_id)))
        self.assertEqual(actual, [{k: change[k] for k in ('verse_id', 'field', 'before', 'after')}
                                  for change in recorded])


class SundarKaandNextBatchTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.canonical = yaml.safe_load((ROOT / 'data/verses/sundar-kaand.yml').read_text())
        cls.sequence = cls.canonical['_meta']['sequence']
        cls.ids = cls.sequence[45:55]

    def test_source_navigation_and_text_only_publication(self):
        self.assertEqual(self.ids, ['chaupai-37', 'chaupai-38', 'chaupai-39', 'chaupai-40',
            'doha-04', 'chaupai-41', 'chaupai-42', 'chaupai-43', 'chaupai-44', 'chaupai-45'])
        self.assertEqual(load_page('chaupai-36')['next_verse'], '/sundar-kaand/chaupai-37/')
        for position, verse_id in enumerate(self.ids, 46):
            with self.subTest(verse=verse_id):
                page, canonical = load_page(verse_id), self.canonical[verse_id]
                self.assertEqual(page['devanagari'], canonical['devanagari'])
                self.assertEqual(page['verse_number'], position)
                self.assertEqual(page['verse_type'], canonical['verse_type'])
                for field in ('source_lines', 'source_number', 'source_section'):
                    self.assertEqual(page.get(field), canonical.get(field))
                self.assertEqual(page['previous_verse'], f'/sundar-kaand/{self.sequence[position-2]}/')
                expected_next = f'/sundar-kaand/{self.sequence[position]}/' if position < 55 else '/sundar-kaand/'
                self.assertEqual(page['next_verse'], expected_next)
                self.assertEqual(page['permalink'], f'/sundar-kaand/{verse_id}/')
                self.assertIs(page['audio_available'], False)
                for field in ('image', 'audio_full', 'audio_slow'):
                    self.assertFalse(page.get(field))
                self.assertEqual(page['generation']['sdk_version'], '0.103.0')
                self.assertEqual(page['generation']['model'], 'gpt-6.2-sol')
                self.assertTrue((ROOT / page['generation']['evaluation']).is_file())

    def test_complete_bilingual_reading_aids(self):
        for verse_id in self.ids:
            with self.subTest(verse=verse_id):
                page = load_page(verse_id)
                target = source_words(self.canonical[verse_id]['devanagari'])
                for field in ('word_meanings', 'phonetic_notes'):
                    covered = set().union(*(source_words(x['word']) for x in page[field]))
                    self.assertEqual(covered, target, field)
                values = [page[x] for x in ('literal_translation', 'interpretive_meaning', 'story')]
                values += list(page['practical_application'].values())
                values += [x['meaning'] for x in page['word_meanings']]
                for value in values:
                    self.assertTrue(value['en'].strip())
                    self.assertRegex(value['hi'], r'[\u0900-\u097f]')
                for field in ('title_en', 'title_hi', 'meaning', 'transliteration'):
                    self.assertTrue(page[field].strip())
                self.assertNotRegex(page['title_en'], r'(?i)(?:chaupai|doha|verse)\s+\d')
                for note in page['phonetic_notes']:
                    self.assertTrue(note['reading_note'].strip())
                    self.assertNotIn('emphasis', note)

    def test_distinctive_source_readings_and_speaker_are_preserved(self):
        self.assertIn('संसका', load_page('chaupai-37')['devanagari'])
        self.assertIn('चीन्हा', load_page('chaupai-38')['devanagari'])
        self.assertIn('Lankini', load_page('chaupai-40')['story']['en'])
        garuda = load_page('chaupai-43')
        self.assertIn('O Garuda', garuda['literal_translation']['en'])
        self.assertIn('गरुड़', garuda['devanagari'])
        self.assertNotIn('गरुअ', garuda['devanagari'])
        self.assertEqual(load_page('doha-04')['source_number'], '४')


if __name__ == '__main__':
    unittest.main()
