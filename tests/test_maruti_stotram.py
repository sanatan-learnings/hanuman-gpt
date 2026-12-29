"""Source fidelity and publication contracts for the Marathi Maruti Stotram."""
import importlib.util
import json
from pathlib import Path
import re
import sys
import tempfile
import unittest
import unicodedata
import yaml
from indic_transliteration import sanscript

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
spec = importlib.util.spec_from_file_location('maruti_parser', ROOT / 'scripts/parse-maruti-stotram.py')
parser = importlib.util.module_from_spec(spec)
spec.loader.exec_module(parser)


class MarutiStotramTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.source = parser.SOURCE.read_text()
        cls.canonical = parser.parse_text(cls.source)
        cls.ids = cls.canonical['_meta']['sequence']

    def test_complete_source_and_separate_colophon_are_preserved(self):
        self.assertEqual(self.ids, [f'shloka-{n:02d}' for n in range(1, 18)])
        lines = self.source.splitlines()
        claimed = []
        for item in [*(self.canonical[vid] for vid in self.ids), *self.canonical['_meta']['nonverse']]:
            start, end = item['source_lines']
            self.assertEqual('\n'.join(lines[start-1:end]), item.get('devanagari', item.get('text')))
            claimed.extend(range(start, end+1))
        self.assertEqual(sorted(claimed), [n for n, line in parser.source_lines(self.source) if line.strip()])
        self.assertEqual(yaml.safe_load(parser.OUTPUT.read_text()), self.canonical)
        self.assertIn('पंधरा', self.canonical['shloka-16']['devanagari'])
        self.assertIn('नि:संदेहो', self.canonical['shloka-16']['devanagari'])
        self.assertIn('माईली', self.canonical['shloka-06']['devanagari'])

    def test_invalid_or_truncated_sources_do_not_overwrite_output(self):
        for text in [self.source.replace('॥ २ ॥', '॥ ३ ॥'),
                     self.source.replace('कोटिच्या कोटि उड्डाणें झेपावे उत्तरेकडे ।\n', ''),
                     self.source.replace(parser.COLOPHON, ''),
                     self.source.replace('--- END SOURCE METADATA ---', ''),
                     self.source.replace('महाबळी', 'unexpected महाबळी'),
                     self.source+'\nअतिरिक्त मजकूर ।\n']:
            with self.subTest(text=text[-60:]), tempfile.TemporaryDirectory() as directory:
                source, output = Path(directory)/'source.txt', Path(directory)/'verses.yml'
                source.write_text(text); output.write_text('previous valid output')
                with self.assertRaises(ValueError):
                    parser.parse_maruti_stotram(source, output)
                self.assertEqual(output.read_text(), 'previous valid output')

    def test_source_is_marathi_with_seventeen_numbered_entries(self):
        self.assertEqual(self.canonical['_meta']['source_language'], 'mr')
        self.assertEqual(self.canonical['_meta']['counts'], {'shloka': 17})
        self.assertEqual([v['kind'] for v in self.canonical['_meta']['nonverse']], ['title', 'colophon'])
        self.assertEqual(len(self.canonical['shloka-17']['devanagari'].splitlines()), 2)

    def test_published_pages_preserve_source_and_reading_path(self):
        def iso(text):
            return unicodedata.normalize('NFC', sanscript.transliterate(
                text, sanscript.DEVANAGARI, sanscript.ISO))
        directory = ROOT / '_verses/maruti-stotram'
        self.assertEqual(sorted(p.stem for p in directory.glob('*.md')), self.ids)
        for i, vid in enumerate(self.ids):
            with self.subTest(verse=vid):
                page = yaml.safe_load((directory / f'{vid}.md').read_text().split('---', 2)[1])
                self.assertEqual(page['devanagari'], self.canonical[vid]['devanagari'])
                self.assertEqual(page['transliteration'], ' '.join(iso(page['devanagari']).split()))
                self.assertEqual(page['source_language'], 'mr')
                self.assertEqual(page['verse_number'], i+1)
                self.assertEqual(page['source_lines'], self.canonical[vid]['source_lines'])
                self.assertEqual(page['previous_verse'], f'/maruti-stotram/{self.ids[i-1]}/' if i else '/maruti-stotram/')
                self.assertEqual(page['next_verse'], f'/maruti-stotram/{self.ids[i+1]}/' if i+1 < len(self.ids) else '/maruti-stotram/')
                self.assertFalse(page['audio_available'])
                self.assertNotIn('image', page)
                self.assertNotIn('phonetic_notes', page)
                source_words = [word for word in re.findall(r'[^\s।॥]+', page['devanagari']) if not word.isdecimal()]
                self.assertEqual([word['word'] for word in page['word_meanings']], source_words)
                for word in page['word_meanings']:
                    self.assertIn(word['word'], page['devanagari'])
                    self.assertEqual(word['roman'], iso(word['word']))
                    self.assertTrue(all(word['meaning'][lang].strip() for lang in ['en', 'hi']))
                for field in ['literal_translation', 'interpretive_meaning', 'story']:
                    self.assertTrue(all(page[field][lang].strip() for lang in ['en', 'hi']))
                for field in ['teaching', 'when_to_use']:
                    self.assertTrue(all(page['practical_application'][field][lang].strip() for lang in ['en', 'hi']))

    def test_collection_keeps_nonverse_material_and_media_policy(self):
        config = yaml.safe_load((ROOT / '_data/collections.yml').read_text())['maruti-stotram']
        self.assertTrue(config['enabled'])
        self.assertTrue(config['text_only'])
        index = yaml.safe_load((ROOT / 'maruti-stotram/index.html').read_text().split('---', 2)[1])
        self.assertEqual(index['source_nonverse'], self.canonical['_meta']['nonverse'])

    def test_editorial_record_reconstructs_published_draft_fields(self):
        evidence = ROOT / 'docs/evidence/maruti-stotram-text'
        edits = json.loads((evidence / 'publication-edits.json').read_text())['changes']
        for vid in self.ids:
            draft = json.loads((evidence / f'{vid}.generated.json').read_text())
            page = yaml.safe_load((ROOT / '_verses/maruti-stotram' / f'{vid}.md').read_text().split('---', 2)[1])
            for edit in (entry for entry in edits if entry['verse_id'] == vid):
                node = draft
                path = [int(p) if p.isdecimal() else p for p in edit['field'].split('.')]
                for part in path[:-1]:
                    node = node[part]
                self.assertEqual(node[path[-1]], edit['before'])
                node[path[-1]] = edit['after']
                self.assertTrue(edit['reason'])
            for field, value in draft.items():
                self.assertEqual(page.get(field, [] if field == 'phonetic_notes' else None), value, (vid, field))
