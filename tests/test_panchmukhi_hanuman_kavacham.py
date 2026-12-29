import importlib.util
from pathlib import Path
import sys
import tempfile
import unittest
import yaml

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
spec = importlib.util.spec_from_file_location('panchmukhi', ROOT / 'scripts/parse-panchmukhi-hanuman-kavacham.py')
parser = importlib.util.module_from_spec(spec)
spec.loader.exec_module(parser)


class PanchmukhiSourceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.text = parser.SOURCE.read_text(encoding='utf-8')
        cls.data = parser.parse_text(cls.text)

    def test_source_lines_are_preserved_and_accounted_for_exactly_once(self):
        source = self.text.splitlines()
        records = {**{key: self.data[key] for key in self.data['_meta']['sequence']},
                   **{row['id']: row for row in self.data['_meta']['supporting_sections']}}
        claimed = []
        for key in self.data['_meta']['source_sequence']:
            record = records[key]
            start, end = record['source_lines']
            self.assertEqual(record['devanagari'], '\n'.join(source[start - 1:end]))
            claimed.extend(n for n in range(start, end + 1) if source[n - 1].strip())
        expected = [n for n, line in parser.source_lines(self.text) if line.strip()]
        self.assertEqual(claimed, expected)
        self.assertEqual(len(claimed), len(set(claimed)))
        self.assertEqual(yaml.safe_load(parser.OUTPUT.read_text()), self.data)

    def test_restarted_numbering_and_ritual_boundaries_remain_separate(self):
        self.assertEqual(self.data['_meta']['sequence'], [f'shloka-{n:02d}' for n in range(1, 22)])
        supporting = self.data['_meta']['supporting_sections']
        dialogue = [row for row in supporting if row['kind'] == 'numbered-verse']
        self.assertEqual([row['id'] for row in dialogue], [f'dialogue-{n:02d}' for n in range(1, 29)])
        self.assertEqual(dialogue[0]['source_number'], self.data['shloka-01']['source_number'])
        self.assertNotEqual(dialogue[0]['devanagari'], self.data['shloka-01']['devanagari'])
        self.assertEqual(len([row for row in supporting if row['section'] == 'ritual']), 7)
        self.assertTrue(self.data['shloka-15']['devanagari'].startswith('इदं कवचं'))
        self.assertNotIn('अथ मन्त्रः', self.data['shloka-15']['devanagari'])
        self.assertIn('श‍ृणुसर्वाङ्गसुन्दरि', self.data['shloka-01']['devanagari'])
        self.assertIn('यदि मुञ्चति मुञ्चति वामलता', self.data['shloka-14']['devanagari'])

    def test_metadata_and_truncation_fail_before_overwriting_canonical_data(self):
        variants = [self.text.replace('--- END SOURCE METADATA ---', ''),
                    self.text.replace('॥ २८॥', '॥ २७॥'),
                    self.text.replace('॥ २१॥', '॥ २२॥'),
                    self.text.replace('यत्कृतं देवदेवेन ध्यानं हनुमतः प्रियम् ॥ १॥', ''),
                    self.text.replace('सर्वाश्चर्यमयं देवं हनुमद्विश्वतोमुखम् ।\n', ''),
                    self.text.replace('ॐ अञ्जनासुताय अङ्गुष्ठाभ्यां नमः ।', ''),
                    self.text.replace(parser.COLOPHON, ''),
                    self.text + '\nWebsite navigation\n']
        for text in variants:
            with self.subTest(tail=text[-60:]), tempfile.TemporaryDirectory() as temp:
                source, output = Path(temp) / 'source.txt', Path(temp) / 'canonical.yml'
                source.write_text(text)
                output.write_text('previous valid data')
                with self.assertRaises(ValueError):
                    parser.parse_panchmukhi(source, output)
                self.assertEqual(output.read_text(), 'previous valid data')

    def test_metadata_does_not_change_sanskrit_or_source_sequence(self):
        changed = self.text.replace('Title: Panchmukhi Hanuman Kavacham', 'Title: Another metadata label 999')
        self.assertEqual(parser.parse_text(changed), self.data)


class PanchmukhiPublicationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        import json
        cls.canonical = parser.parse_text(parser.SOURCE.read_text())
        cls.ids = cls.canonical['_meta']['sequence']
        cls.evidence_path = 'docs/evidence/panchmukhi-hanuman-kavacham.json'
        cls.evidence = json.loads((ROOT / cls.evidence_path).read_text())

    def page(self, vid):
        return yaml.safe_load((ROOT / '_verses/panchmukhi-hanuman-kavacham' / f'{vid}.md').read_text().split('---', 2)[1])

    def test_all_twenty_one_pages_preserve_source_and_have_bilingual_reading_fields(self):
        import re
        from indic_transliteration import sanscript
        import unicodedata
        def words(text):
            return set(re.sub(r'[।॥|.,;:!?\d–—()\[\]{}]+', ' ', text).split())
        def roman(text):
            return unicodedata.normalize('NFC', sanscript.transliterate(text.replace('\u200d', '').replace('\u200c', ''), sanscript.DEVANAGARI, sanscript.ISO))
        for position, vid in enumerate(self.ids, 1):
            with self.subTest(verse=vid):
                page = self.page(vid)
                source = self.canonical[vid]
                self.assertEqual(page['devanagari'], source['devanagari'])
                self.assertEqual(page['source_number'], source['source_number'])
                self.assertEqual(page['source_lines'], source['source_lines'])
                self.assertEqual(page['verse_number'], position)
                self.assertEqual(page['transliteration'], ' '.join(roman(source['devanagari']).split()))
                for field in ['literal_translation', 'interpretive_meaning', 'story']:
                    self.assertTrue(page[field]['en'].strip())
                    self.assertRegex(page[field]['hi'], r'[\u0900-\u097f]')
                for field in ['teaching', 'when_to_use']:
                    self.assertTrue(page['practical_application'][field]['en'].strip())
                    self.assertRegex(page['practical_application'][field]['hi'], r'[\u0900-\u097f]')
                for field in ['phonetic_notes', 'word_meanings']:
                    self.assertEqual(set().union(*(words(item['word']) for item in page[field])), words(source['devanagari']))
                for item in page['word_meanings']:
                    self.assertEqual(item['roman'], roman(item['word']))
                self.assertEqual(page['translation']['en'], page['literal_translation']['en'])
                self.assertFalse(page['audio_available'])
                self.assertNotIn('image', page)
                previous = self.ids[position - 2] + '/' if position > 1 else ''
                following = self.ids[position] + '/' if position < len(self.ids) else ''
                self.assertEqual(page['previous_verse'], '/panchmukhi-hanuman-kavacham/' + previous)
                self.assertEqual(page['next_verse'], '/panchmukhi-hanuman-kavacham/' + following)

    def test_every_publication_edit_is_recorded_against_the_original_draft(self):
        import copy
        for vid in self.ids:
            expected = copy.deepcopy(self.evidence['drafts'][vid])
            for edit in self.evidence['publication_edits']:
                if edit['verse_id'] != vid:
                    continue
                parts = [int(part) if part.isdigit() else part for part in edit['field'].split('.')]
                node = expected
                for part in parts[:-1]:
                    node = node[part]
                self.assertEqual(node[parts[-1]], edit['before'])
                self.assertTrue(edit['reason'])
                node[parts[-1]] = edit['after']
            page = self.page(vid)
            for field, value in expected.items():
                self.assertEqual(page[field], value, f'{vid}: unrecorded edit to {field}')
            self.assertEqual(page['generation']['evaluation'], self.evidence_path)
            self.assertEqual(page['generation']['draft_id'], vid)
            self.assertEqual(page['generation']['model'], 'gpt-6.2-sol')
        self.assertEqual(len(self.evidence['requests']), 21)
        self.assertTrue(all(report['http_status'] == 200 and report['status'] == 'completed' for report in self.evidence['requests']))

    def test_registration_and_supporting_sections_do_not_create_duplicate_verse_pages(self):
        collections = yaml.safe_load((ROOT / '_data/collections.yml').read_text())
        config = collections['panchmukhi-hanuman-kavacham']
        self.assertTrue(config['enabled'])
        self.assertTrue(config['text_only'])
        self.assertEqual(config['canonical_entries'], 21)
        self.assertIn('Panchmukhi Kavach Stotra', config['search_aliases'])
        self.assertEqual(len(list((ROOT / '_verses/panchmukhi-hanuman-kavacham').glob('*.md'))), 21)
        landing = (ROOT / 'panchmukhi-hanuman-kavacham/index.html').read_text()
        self.assertIn('canonical_meta.supporting_sections', landing)
        self.assertIn('28-verse dialogue', landing)
        self.assertIn("'/hanuman-kavacham/'", landing)
        self.assertIn('outside the 21 translated verse pages', landing)
        self.assertIn('uncertain', self.page('shloka-14')['literal_translation']['en'])
        self.assertIn('अनिश्चित', self.page('shloka-14')['literal_translation']['hi'])
        self.assertIn('unnumbered mantras', self.page('shloka-14')['story']['en'])

    def test_embedding_evidence_has_both_languages_and_compatible_reference_vectors(self):
        reports = self.evidence['embeddings']['reports']
        self.assertEqual({row['provider'] for row in reports}, {'openai', 'huggingface'})
        for row in reports:
            self.assertTrue(row['existing_payloads_unchanged'])
            self.assertEqual(row['counts'], {'en': 21, 'hi': 21})
            self.assertEqual(row['new_vectors'], 42)
            self.assertEqual(len(row['documents']), 42)
        hf = next(row for row in reports if row['provider'] == 'huggingface')
        self.assertEqual(hf['metadata']['max_seq_length'], 128)
        self.assertFalse(hf['metadata']['normalize_embeddings'])
        self.assertTrue(all(row['cosine_to_existing'] > .995 for row in hf['metadata']['baseline_checks']))


if __name__ == '__main__':
    unittest.main()
