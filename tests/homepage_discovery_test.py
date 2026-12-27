"""Build a deliberately incomplete collection to verify honest homepage coverage."""
import json
import os
from pathlib import Path
import subprocess
import tempfile
import unittest
import yaml

ROOT = Path(__file__).resolve().parents[1]


class HomepageDiscoveryTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.temp = tempfile.TemporaryDirectory()
        cls.root = Path(cls.temp.name) / 'source'
        cls.site = Path(cls.temp.name) / 'site'
        for directory in ['_data', '_verses', '_learning', '_layouts', 'data/verses', 'audio/hanuman-chalisa', 'images']:
            (cls.root / directory).mkdir(parents=True)
        def write(path, value):
            (cls.root / path).write_text(value)
        cls.write = staticmethod(write)
        config = {'url': 'https://example.test', 'baseurl': '/sample', 'collections': {'verses': {'output': True}, 'learning': {'output': True}}}
        write('_config.yml', yaml.safe_dump(config))
        write('_data/collections.yml', yaml.safe_dump({'hanuman-chalisa': {'enabled': True, 'name_en': 'Chalisa', 'name_hi': 'चालीसा', 'permalink_base': '/chalisa/'}, 'disabled': {'enabled': False}}))
        write('_data/chalisa-learning.json', json.dumps({'repository': 'example/guide', 'revision': 'a' * 40, 'title': 'Guide', 'credit': 'Authors', 'license': 'CC BY-SA 4.0', 'chapters': [{'number': 1, 'slug': 'intro', 'status': 'published', 'question': 'Who?'}, {'number': 2, 'slug': 'planned', 'status': 'in-development'}]}))
        # YAML extension and exact ID coverage are intentional regressions.
        write('data/verses/hanuman-chalisa.yaml', yaml.safe_dump({'_meta': {'sequence': ['verse-01', 'verse-02', 'missing']}}))
        for layout in ['verse', 'learning']:
            write('_layouts/' + layout + '.html', '{{ page.reading_entry | jsonify }}{{ content }}')
        cls.data = {'layout': 'verse', 'collection_key': 'hanuman-chalisa', 'title_en': 'A verse', 'title_hi': 'एक पद', 'devanagari': 'जय', 'transliteration': 'jaya', 'literal_translation': {'en': 'Hail', 'hi': 'जय'}, 'interpretive_meaning': {'en': 'Meaning', 'hi': 'भावार्थ'}, 'image': '/images/verse.png'}
        cls.doc('_verses/verse-01.md', {**cls.data, 'permalink': '/chalisa/verse-01/'})
        cls.doc('_verses/verse-02.md', {**cls.data, 'permalink': '/chalisa/verse-02/', 'literal_translation': {'en': '', 'hi': '  '}, 'interpretive_meaning': {'en': 'Meaning', 'hi': ''}, 'image': '/images/empty.png', 'audio_available': False})
        for name, overrides in [('draft', {'draft': True}), ('unpublished', {'published': False}), ('future', {'date': '2099-01-01'}), ('disabled', {'collection_key': 'disabled'})]:
            cls.doc('_verses/' + name + '.md', {**cls.data, **overrides, 'permalink': '/' + name + '/'})
        cls.doc('_learning/intro.md', {'layout': 'learning', 'title': 'Introduction', 'part': 1, 'permalink': '/learn/intro/'})
        cls.doc('_learning/planned.md', {'layout': 'learning', 'part': 2, 'permalink': '/learn/planned/'})
        write('images/verse.png', 'nonempty-fixture-image')
        write('images/empty.png', '')
        write('audio/hanuman-chalisa/verse-01-full.mp3', '')
        write('audio/hanuman-chalisa/verse-01-slow.mp3', 'nonempty-fixture-audio')
        write('audio/hanuman-chalisa/verse-02-full.mp3', 'excluded-by-flag')
        subprocess.run(['bundle', 'exec', 'jekyll', 'build', '--source', str(cls.root), '--destination', str(cls.site)], cwd=ROOT, env=os.environ.copy(), check=True, capture_output=True, text=True, timeout=60)
        cls.manifest = json.loads((cls.site / 'assets/data/homepage-discovery.json').read_text())
        cls.coverage = cls.manifest['collections']['hanuman-chalisa']

    @classmethod
    def doc(cls, path, data):
        cls.write(path, '---\n' + yaml.safe_dump(data, allow_unicode=True) + '---\n')

    @classmethod
    def tearDownClass(cls):
        cls.temp.cleanup()

    def test_publication_coverage_excludes_hidden_pages_and_uses_canonical_sequence(self):
        self.assertEqual(self.coverage['published'], 2)
        self.assertEqual(self.coverage['canonical'], 3)
        self.assertFalse(self.coverage['complete'])
        self.assertNotIn('disabled', self.manifest['collections'])

    def test_media_requires_nonempty_files_and_respects_opt_out(self):
        self.assertEqual(self.coverage['counts']['audio'], 1)
        self.assertEqual(self.coverage['counts']['images'], 1)

    def test_language_gaps_are_distinct_and_identify_affected_verses(self):
        self.assertEqual(self.coverage['counts']['reading'], 1)
        self.assertEqual(self.coverage['counts']['meaning_en'], 2)
        self.assertEqual(self.coverage['counts']['meaning_hi'], 1)
        self.assertEqual(self.coverage['basic_support_gaps']['translation_hi'], ['verse-02'])
        self.assertEqual(self.coverage['basic_support_gaps']['roman'], [])

    def test_resume_inventory_contains_only_published_reading_destinations_with_baseurl(self):
        self.assertEqual(set(self.manifest['readings']), {'/sample/chalisa/verse-01/', '/sample/chalisa/verse-02/', '/sample/learn/intro/'})
        self.assertTrue(self.manifest['readings']['/sample/learn/intro/']['english_only'])
        self.assertEqual(self.manifest['readings']['/sample/chalisa/verse-01/']['title_hi'], 'एक पद')
