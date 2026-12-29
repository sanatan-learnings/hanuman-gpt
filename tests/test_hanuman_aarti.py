"""Source, refrain and publication contracts for the selected Hindi Aarti."""
import importlib.util
import json
from pathlib import Path
import re
import sys
import tempfile
import unicodedata
import unittest
import yaml
from indic_transliteration import sanscript

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
spec = importlib.util.spec_from_file_location('aarti_parser', ROOT / 'scripts/parse-hanuman-aarti.py')
parser = importlib.util.module_from_spec(spec)
spec.loader.exec_module(parser)


class HanumanAartiTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.source = parser.SOURCE.read_text()
        cls.canonical = parser.parse_text(cls.source)
        cls.ids = cls.canonical['_meta']['sequence']

    def test_source_lines_and_printed_refrain_are_preserved_once(self):
        self.assertEqual(self.ids, [f'pada-{n:02d}' for n in range(1, 13)])
        self.assertEqual(yaml.safe_load(parser.OUTPUT.read_text()), self.canonical)
        lines, claimed = self.source.splitlines(), []
        for row in [*(self.canonical[vid] for vid in self.ids), *self.canonical['_meta']['nonverse']]:
            start, end = row['source_lines']
            self.assertEqual('\n'.join(lines[start-1:end]), row.get('devanagari', row.get('text')))
            claimed.extend(range(start, end+1))
        self.assertEqual(sorted(claimed), [n for n, line in parser.source_lines(self.source) if line.strip()])
        self.assertEqual(self.canonical['_meta']['opening_refrain'], 'pada-01')
        self.assertFalse(self.canonical['_meta']['repeated_refrains_printed'])
        self.assertEqual([self.canonical[v]['source_page'] for v in self.ids], [1]*5+[2]*6+[3])
        self.assertEqual(sum(self.canonical[v]['section'] == 'refrain' for v in self.ids), 1)
        self.assertIn('पैठी पताल तोरि जम-कारे', self.canonical['pada-08']['devanagari'])
        self.assertIn('सकारे', self.canonical['pada-07']['devanagari'])

    def test_invalid_sources_never_overwrite_previous_output(self):
        for bad in [self.source.replace('॥ २', '॥ ३'),
                    self.source.replace(self.canonical['pada-07']['devanagari'], ''),
                    self.source+'\nअतिरिक्त पद ।\n',
                    self.source.replace('--- END SOURCE METADATA ---', ''),
                    self.source.replace('आरती कीजै', 'unexpected आरती कीजै'),
                    self.source.replace('जाके बलसे', 'जाके\nबलसे')]:
            with self.subTest(source=bad[-60:]), tempfile.TemporaryDirectory() as directory:
                source, output = Path(directory)/'source.txt', Path(directory)/'output.yml'
                source.write_text(bad); output.write_text('prior output')
                with self.assertRaises(ValueError):
                    parser.parse_hanuman_aarti(source, output)
                self.assertEqual(output.read_text(), 'prior output')

    def test_pages_have_complete_bilingual_fields_source_words_and_reading_path(self):
        directory = ROOT / '_verses/hanuman-aarti'
        self.assertEqual(sorted(p.stem for p in directory.glob('*.md')), self.ids)
        def iso(text):
            return unicodedata.normalize('NFC', sanscript.transliterate(text, sanscript.DEVANAGARI, sanscript.ISO))
        for i, vid in enumerate(self.ids):
            with self.subTest(verse=vid):
                p = yaml.safe_load((directory/f'{vid}.md').read_text().split('---', 2)[1])
                self.assertEqual(p['devanagari'], self.canonical[vid]['devanagari'])
                self.assertEqual(p['source_lines'], self.canonical[vid]['source_lines'])
                self.assertEqual(p['source_number'], self.canonical[vid]['source_number'])
                self.assertEqual(p['transliteration'], ' '.join(iso(p['devanagari']).split()))
                self.assertEqual(p['source_language'], 'hi')
                self.assertEqual(p['verse_number'], i+1)
                self.assertEqual(p['permalink'], f'/hanuman-aarti/{vid}/')
                self.assertEqual(p['previous_verse'], f'/hanuman-aarti/{self.ids[i-1]}/' if i else '/hanuman-aarti/')
                self.assertEqual(p['next_verse'], f'/hanuman-aarti/{self.ids[i+1]}/' if i+1 < len(self.ids) else '/hanuman-aarti/')
                self.assertFalse(p['audio_available'])
                self.assertNotIn('image', p)
                self.assertNotIn('phonetic_notes', p)
                words = [w for w in re.findall(r'[^\s।॥]+', p['devanagari']) if not w.isdecimal()]
                self.assertEqual([w['word'] for w in p['word_meanings']], words)
                for word in p['word_meanings']:
                    self.assertEqual(word['roman'], iso(word['word']))
                    self.assertTrue(all(word['meaning'][lang].strip() for lang in ['en', 'hi']))
                for field in ['literal_translation', 'interpretive_meaning', 'story']:
                    self.assertTrue(all(p[field][lang].strip() for lang in ['en', 'hi']))
                for field in ['teaching', 'when_to_use']:
                    self.assertTrue(all(p['practical_application'][field][lang].strip() for lang in ['en', 'hi']))

    def test_draft_edits_are_auditable(self):
        evidence = ROOT/'docs/evidence/hanuman-aarti-text'
        edits = json.loads((evidence/'publication-edits.json').read_text())['changes']
        for vid in self.ids:
            draft = json.loads((evidence/f'{vid}.generated.json').read_text())
            page = yaml.safe_load((ROOT/'_verses/hanuman-aarti'/f'{vid}.md').read_text().split('---', 2)[1])
            for edit in (e for e in edits if e['verse_id'] == vid):
                node = draft
                path = [int(p) if p.isdecimal() else p for p in edit['field'].split('.')]
                for part in path[:-1]:
                    node = node[part]
                self.assertEqual(node[path[-1]], edit['before'])
                node[path[-1]] = edit['after']
                self.assertTrue(edit['reason'])
            for field, value in draft.items():
                self.assertEqual(page.get(field, [] if field == 'phonetic_notes' else None), value, (vid, field))

    def test_registration_preserves_text_only_policy_and_search_names(self):
        config = yaml.safe_load((ROOT/'_data/collections.yml').read_text())['hanuman-aarti']
        self.assertTrue(config['enabled'])
        self.assertTrue(config['text_only'])
        self.assertEqual(config['canonical_entries'], 12)
        self.assertEqual(config['author_en'], 'Traditional')
        self.assertIn('Aarti Kije Hanuman Lala Ki', config['search_aliases'])
        self.assertIn('आरती कीजै हनुमान लला की', config['search_aliases'])
        self.assertNotIn('Twelve', config['description_en'])
        index = yaml.safe_load((ROOT/'hanuman-aarti/index.html').read_text().split('---', 2)[1])
        self.assertEqual(index['source_nonverse'], self.canonical['_meta']['nonverse'])
