"""Render the shared library templates with complete, partial and ungrouped texts."""
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest

from bs4 import BeautifulSoup
import yaml

ROOT = Path(__file__).resolve().parents[1]


class SacredTextsTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.temp = tempfile.TemporaryDirectory()
        source = Path(cls.temp.name).resolve() / 'source'
        cls.output = Path(cls.temp.name).resolve() / 'site'
        for directory in ['_data', '_includes', '_layouts', '_verses', '_learning', 'data/verses']:
            (source / directory).mkdir(parents=True)

        def write(name, value):
            (source / name).write_text(value)

        def data(name, value):
            write(name, yaml.safe_dump(value, allow_unicode=True))

        data('_config.yml', {'url': 'https://example.test', 'baseurl': '/preview', 'collections': {'verses': {'output': True}, 'learning': {'output': True}}})
        data('_data/chalisa-learning.yml', {'repository': 'example/guide', 'revision': 'a' * 40, 'title': 'Guide', 'credit': 'Authors', 'license': 'CC BY-SA 4.0', 'chapters': []})
        for name in ['collections-grid.html', 'collection-card.html', 'collection-language.html', 'collection-feature-badge.html', 'collection-feature-status.html']:
            shutil.copy(ROOT / '_includes' / name, source / '_includes' / name)
        shutil.copy(ROOT / '_data/homepage.yml', source / '_data/homepage.yml')
        shutil.copy(ROOT / '_data/source-languages.yml', source / '_data/source-languages.yml')
        groups = yaml.safe_load((ROOT / '_data/sacred-texts.yml').read_text())
        groups['groups'].append({'id': 'hidden', 'title_en': 'Hidden group', 'collections': ['disabled']})
        data('_data/sacred-texts.yml', groups)
        collections = {}
        for key in ['hanuman-chalisa', 'sundar-kaand', 'hanuman-kavacham', 'future-text', 'disabled']:
            collections[key] = {'key': key, 'name_en': key, 'name_hi': 'प्रार्थना', 'author_en': 'Traditional', 'author_hi': 'पारंपरिक', 'description_en': 'An explanation.', 'description_hi': 'एक परिचय।', 'enabled': key != 'disabled', 'text_only': True, 'permalink_base': '/' + key + '/'}
        collections['hanuman-kavacham'].update({'count_label_en': 'verses', 'count_label_hi': 'श्लोक'})
        collections['sundar-kaand'].update({'source_language': 'awd', 'additional_source_languages': ['sa']})
        data('_data/collections.yml', collections)
        for key in collections:
            ids = ['verse-01', 'verse-02'] if key == 'sundar-kaand' else ['verse-01']
            if key != 'future-text':
                data('data/verses/' + key + '.yml', {'_meta': {'sequence': ids}})
            front = {'layout': 'verse', 'collection_key': key, 'permalink': '/' + key + '/verse-01/', 'title_en': 'A verse', 'title_hi': 'एक पद'}
            folder = source / '_verses' / key
            folder.mkdir()
            (folder / 'verse-01.md').write_text('---\n' + yaml.safe_dump(front) + '---\n')
        write('_layouts/verse.html', '{{ content }}')
        write('index.html', "---\n---\n<h2>Sacred texts</h2>{% include collections-grid.html heading='h3' %}")
        write('library.html', "---\n---\n<h1>Sacred texts</h1>{% include collections-grid.html %}")
        result = subprocess.run(['bundle', 'exec', 'jekyll', 'build', '--source', str(source), '--destination', str(cls.output)], cwd=ROOT, env=os.environ.copy(), check=False, capture_output=True, text=True, timeout=60)
        if result.returncode:
            raise RuntimeError(result.stdout + result.stderr)
        cls.home = BeautifulSoup((cls.output / 'index.html').read_text(), 'html.parser')
        cls.library = BeautifulSoup((cls.output / 'library.html').read_text(), 'html.parser')

    @classmethod
    def tearDownClass(cls):
        cls.temp.cleanup()

    def test_all_enabled_texts_appear_once_with_future_text_fallback(self):
        expected = ['/preview/' + key + '/' for key in ['hanuman-chalisa', 'sundar-kaand', 'hanuman-kavacham', 'future-text']]
        for page in [self.home, self.library]:
            self.assertEqual([link['href'] for link in page.select('.collection-card-main')], expected)
            self.assertEqual(page.select_one('#texts-more').get_text(' ', strip=True), 'More texts अन्य ग्रंथ')
            self.assertIsNone(page.select_one('#texts-hidden'))
            mixed = page.select_one('a[href="/preview/sundar-kaand/"] .collection-language')
            self.assertIn('Awadhi, Sanskrit', mixed.select_one('[data-lang="en"]').get_text())
            self.assertIn('अवधी, संस्कृत', mixed.select_one('[data-lang="hi"]').get_text())
            self.assertIsNone(page.select_one('a[href="/preview/future-text/"] .collection-language'))
            for link in page.select('.collection-sections-nav a'):
                self.assertIsNotNone(page.select_one(link['href']))

    def test_section_and_card_heading_levels_and_beginner_label(self):
        for page, section, card in [(self.home, 'h3', 'h4'), (self.library, 'h2', 'h3')]:
            self.assertEqual(len(page.select('.collection-group > ' + section)), 4)
            self.assertEqual(len(page.select('.collection-title > ' + card)), 4)
            self.assertEqual(len(page.select('.collection-start')), 1)
            self.assertIn('A good place to begin', page.select_one('.collection-start').get_text())

    def test_editorial_groups_have_unique_anchors_and_collection_placements(self):
        groups = yaml.safe_load((ROOT / '_data/sacred-texts.yml').read_text())['groups']
        registry = yaml.safe_load((ROOT / '_data/collections.yml').read_text())
        ids = [group['id'] for group in groups]
        keys = [key for group in groups for key in group['collections']]
        self.assertEqual(len(ids), len(set(ids)))
        self.assertNotIn('more', ids)
        self.assertEqual(len(keys), len(set(keys)))
        self.assertTrue(set(keys).issubset(registry))

    def test_counts_distinguish_entries_verses_partial_and_unknown_totals(self):
        cards = self.library.select('.collection-card')
        for index, expected_en, expected_hi in [
            (0, 'Complete · 1 entry', 'पूर्ण · 1 पाठ-अंश'),
            (1, '1 of 2 entries available', '2 में से 1 पाठ-अंश उपलब्ध'),
            (2, 'Complete · 1 verse', 'पूर्ण · 1 श्लोक'),
            (3, '1 entry available · Total not recorded', '1 पाठ-अंश उपलब्ध · कुल संख्या दर्ज नहीं'),
        ]:
            publication = cards[index].select_one('.collection-publication')
            self.assertEqual(publication.select_one('[data-lang="en"]').get_text(' ', strip=True), expected_en)
            self.assertEqual(publication.select_one('[data-lang="hi"]').get_text(' ', strip=True), expected_hi)
