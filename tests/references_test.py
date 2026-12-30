"""Exercise reference provenance, publication filtering and rendered bibliography links."""
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest
from urllib.parse import unquote, urlsplit

from bs4 import BeautifulSoup
import yaml

ROOT = Path(__file__).resolve().parents[1]


class ReferencesTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.temp = tempfile.TemporaryDirectory()
        cls.source = Path(cls.temp.name).resolve() / 'source'
        cls.output = Path(cls.temp.name).resolve() / 'site'
        for directory in ['_data', '_includes', '_layouts', '_verses', '_learning', 'sources']:
            (cls.source / directory).mkdir(parents=True)
        cls.write_data('_config.yml', {'url': 'https://example.test', 'baseurl': '/preview', 'collections': {'verses': {'output': True}, 'learning': {'output': True}}})
        for name in ['references.yml', 'collections.yml', 'source-languages.yml']:
            shutil.copy(ROOT / '_data' / name, cls.source / '_data' / name)
        for name in ['reference-entry.html', 'collection-reference-link.html', 'collection-language.html']:
            shutil.copy(ROOT / '_includes' / name, cls.source / '_includes' / name)
        shutil.copy(ROOT / 'sources/index.html', cls.source / 'sources/index.html')
        cls.write('_layouts/default.html', '{{ content }}')
        cls.write('_layouts/verse.html', '{{ content }}')
        cls.write('_layouts/learning.html', '{{ content }}')
        registry = yaml.safe_load((ROOT / '_data/collections.yml').read_text())
        for reference in yaml.safe_load((ROOT / '_data/references.yml').read_text())['references']:
            if reference.get('reading_path'):
                folder = cls.source / reference['reading_path'].strip('/')
                folder.mkdir(parents=True, exist_ok=True)
                (folder / 'index.html').write_text('---\n---\nBackground reading')
        for key, config in registry.items():
            folder = cls.source / config['permalink_base'].strip('/')
            folder.mkdir(parents=True, exist_ok=True)
            (folder / 'index.html').write_text('---\n---\n{% include collection-reference-link.html collection="' + key + '" %}')
        guide = {'repository': 'example/guide', 'revision': 'a' * 40, 'title': 'Guide', 'credit': 'Authors', 'license': 'CC BY-SA 4.0', 'license_url': 'https://creativecommons.org/licenses/by-sa/4.0/', 'chapters': [{'number': 1, 'title': 'Published guide', 'status': 'published'}, {'number': 2, 'title': 'Planned guide', 'status': 'in-development'}, {'number': 3, 'title': 'Hidden guide', 'status': 'in-development'}]}
        for chapter in guide['chapters']:
            chapter['slug'] = 'chapter-' + str(chapter['number'])
            chapter['route'] = '/learn/' + ('published' if chapter['number'] == 1 else chapter['slug']) + '/'
        cls.write_data('_data/chalisa-learning.yml', guide)
        cls.document('_learning/published.md', {'layout': 'learning', 'part': 1, 'permalink': '/learn/published/'}, '[A translation](https://example.org/book?q=one&view=two)\n\n[Duplicate](https://example.org/book?q=one&view=two)\n\n[Unicode source](https://example.org/संस्कृत/)\n\n[Project issue](https://github.com/sanatan-learnings/hanuman-gpt/issues/20)\n\n[Licence](https://creativecommons.org/licenses/by-sa/4.0/)\n\n[Internal](/chalisa/)\n\n[Unsafe](javascript:alert)')
        cls.document('_learning/planned.md', {'layout': 'learning', 'part': 2}, '[Planned only](https://planned.example/)')
        cls.document('_learning/hidden.md', {'layout': 'learning', 'part': 3, 'published': False}, '[Hidden only](https://hidden.example/)')
        cls.document('_verses/verse-01.md', {'layout': 'verse', 'collection_key': 'hanuman-chalisa', 'permalink': '/chalisa/verse-01/', 'title_en': 'A verse', 'title_hi': 'एक पद', 'puranic_context': [{'source_texts': [{'text': 'Ananda Ramayan'}]}]}, '<h2 id="sources">Context</h2>')
        cls.document('_verses/hidden.md', {'layout': 'verse', 'collection_key': 'hanuman-chalisa', 'published': False, 'puranic_context': [{'source_texts': [{'text': 'Shiv Puran Part1'}]}]})
        cls.build(cls.source, cls.output)
        cls.page = BeautifulSoup((cls.output / 'sources/index.html').read_text(), 'html.parser')

    @classmethod
    def write(cls, name, value):
        (cls.source / name).write_text(value)

    @classmethod
    def write_data(cls, name, value):
        cls.write(name, yaml.safe_dump(value, allow_unicode=True))

    @classmethod
    def document(cls, name, front, content=''):
        cls.write(name, '---\n' + yaml.safe_dump(front, allow_unicode=True) + '---\n' + content)

    @classmethod
    def build(cls, source, output, expected_success=True):
        result = subprocess.run(['bundle', 'exec', 'jekyll', 'build', '--source', str(source), '--destination', str(output)], cwd=ROOT, env=os.environ.copy(), capture_output=True, text=True, timeout=60)
        if expected_success and result.returncode:
            raise RuntimeError(result.stdout + result.stderr)
        return result

    @classmethod
    def tearDownClass(cls):
        cls.temp.cleanup()

    def test_registry_covers_each_enabled_collection_and_has_valid_provenance_fields(self):
        registry = yaml.safe_load((ROOT / '_data/references.yml').read_text())['references']
        collections = yaml.safe_load((ROOT / '_data/collections.yml').read_text())
        ids = [record['id'] for record in registry]
        self.assertEqual(len(ids), len(set(ids)))
        collection_ids = [record['collection'] for record in registry if 'collection' in record]
        self.assertEqual(len(collection_ids), len(set(collection_ids)))
        self.assertTrue({key for key, value in collections.items() if value['enabled']}.issubset(collection_ids))
        self.assertEqual(
            {record['source_file'] for record in registry if record.get('source_file')},
            {str(path.relative_to(ROOT)) for path in (ROOT / 'data/sources').glob('*.txt')},
        )
        for record in registry:
            self.assertIn(record['group'], ['texts', 'background', 'proposed', 'retired'])
            self.assertIn(record['status'], ['in-use', 'selected', 'provenance-gap', 'proposed', 'retired'])
            for field in ['edition', 'use', 'note']:
                for language in ['en', 'hi']:
                    self.assertTrue(record[field][language].strip(), (record['id'], field, language))
            for link in record['links']:
                self.assertIn(urlsplit(link['url']).scheme, ['http', 'https'])
                self.assertTrue(urlsplit(link['url']).netloc)
            if record.get('source_file'):
                self.assertTrue((ROOT / record['source_file']).is_file())
            if record.get('collection'):
                files = [ROOT / 'data/verses' / (record['collection'] + suffix) for suffix in ['.yml', '.yaml']]
                canonical = yaml.safe_load(next(path for path in files if path.is_file()).read_text())
                source = canonical.get('_meta', {}).get('source', '')
                if source.startswith(('https://', 'http://')):
                    self.assertIn(unquote(source), [unquote(link['url']) for link in record['links']])

    def test_selected_pending_and_proposed_sources_are_distinct(self):
        pending = self.page.select_one('#sankat-mochan-hanumanashtak')
        self.assertIn('reconciliation pending', pending.select_one('.reference-status').get_text())
        self.assertIn('Edition not recorded', self.page.select_one('#hanuman-chalisa .reference-status').get_text())
        proposal = self.page.select_one('#parasara-samhita')
        self.assertEqual(proposal.parent.select_one('h2')['id'], 'proposed')
        self.assertIn('Not integrated', proposal.get_text())

    def test_browse_cards_and_compact_disclosures_preserve_visible_source_gaps(self):
        cards = self.page.select('.reference-browse-card')
        self.assertEqual([card['href'] for card in cards], ['#texts', '#background', '#learn-references'])
        registry = yaml.safe_load((ROOT / '_data/references.yml').read_text())['references']
        self.assertCountEqual(
            [item.find_parent('article')['id'] for item in self.page.select('.reference-details')],
            [record['id'] for record in registry],
        )
        self.assertFalse(any(item.has_attr('open') for item in self.page.select('.reference-details')))
        for key in ['hanuman-chalisa', 'sankat-mochan-hanumanashtak']:
            status = self.page.select_one('#' + key + ' .reference-status')
            self.assertIsNone(status.find_parent('details'))
        proposed = self.page.select_one('#parasara-samhita').find_parent('details')
        self.assertIsNotNone(proposed)
        self.assertFalse(proposed.has_attr('open'))

    def test_guide_links_follow_published_pin_deduplicate_and_preserve_original_urls(self):
        lists = self.page.select('.guide-reference-list')
        self.assertEqual(len(lists), 1)
        urls = [link['href'] for link in lists[0].select('li a')]
        self.assertEqual(urls, ['https://example.org/book?q=one&view=two', 'https://example.org/संस्कृत/'])
        self.assertIsNotNone(self.page.select_one('a[href="https://github.com/example/guide/tree/' + 'a' * 40 + '"]'))
        self.assertEqual(lists[0].select_one('a[data-fixed-lang]')['href'], '/preview/learn/published/?lang=en')

    def test_background_usage_comes_from_published_citations(self):
        links = self.page.select('#ananda-ramayan .reference-citing-pages a')
        self.assertEqual([link['href'] for link in links], ['/preview/chalisa/verse-01/#sources'])
        self.assertIsNone(self.page.select_one('#shiv-puran-part1 .reference-citing-pages'))

    def test_rendered_internal_links_and_anchors_exist_under_baseurl(self):
        ids = [tag['id'] for tag in self.page.select('[id]')]
        self.assertEqual(len(ids), len(set(ids)))
        for link in self.page.select('a[href]'):
            url = urlsplit(link['href'])
            if url.scheme or url.netloc:
                continue
            if not url.path:
                self.assertIsNotNone(self.page.find(id=url.fragment))
                continue
            self.assertTrue(url.path.startswith('/preview/'))
            target = self.output / url.path.removeprefix('/preview/')
            if url.path.endswith('/'):
                target /= 'index.html'
            self.assertTrue(target.is_file(), link['href'])
            if url.fragment:
                self.assertIsNotNone(BeautifulSoup(target.read_text(), 'html.parser').find(id=url.fragment))
        for path in self.output.rglob('index.html'):
            if path.parent == self.output / 'sources':
                continue
            for link in BeautifulSoup(path.read_text(), 'html.parser').select('.collection-reference-link a'):
                self.assertIsNotNone(self.page.find(id=urlsplit(link['href']).fragment))

    def test_build_rejects_unregistered_collection_and_background_source(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp).resolve()
            source = root / 'source'
            shutil.copytree(self.source, source)
            registry_path = source / '_data/collections.yml'
            registry = yaml.safe_load(registry_path.read_text())
            registry['unregistered'] = {'enabled': True}
            registry_path.write_text(yaml.safe_dump(registry))
            result = self.build(source, root / 'site', expected_success=False)
            self.assertNotEqual(result.returncode, 0)
            self.assertIn('Add source records for: unregistered', result.stdout + result.stderr)
            del registry['unregistered']
            registry_path.write_text(yaml.safe_dump(registry))
            verse = source / '_verses/verse-01.md'
            verse.write_text(verse.read_text().replace('Ananda Ramayan', 'Unknown Chronicle'))
            result = self.build(source, root / 'site', expected_success=False)
            self.assertNotEqual(result.returncode, 0)
            self.assertIn('Register background sources: Unknown Chronicle', result.stdout + result.stderr)
