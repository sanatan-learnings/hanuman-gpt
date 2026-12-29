"""Exercise actual Jekyll builds: publication filtering, raw exports and previews."""
import json
import os
import subprocess
import tempfile
import unittest
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[1]


class AgenticExportsTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.temp = tempfile.TemporaryDirectory()
        cls.root = Path(cls.temp.name) / 'source'
        cls.site = Path(cls.temp.name) / 'site'
        for directory in ['_data', '_verses/active', '_verses/disabled', '_learning', '_layouts', 'data/verses', 'content/v1']:
            (cls.root / directory).mkdir(parents=True)
        config = {'url': 'https://example.test', 'baseurl': '/sample', 'title': 'DO NOT SUBSTITUTE',
                  'collections': {'verses': {'output': True}, 'learning': {'output': True}}}
        cls.write('_config.yml', yaml.safe_dump(config))
        cls.write('_data/collections.yml', yaml.safe_dump({
            'active': {'enabled': True, 'name_en': 'Active', 'name_hi': 'संग्रह', 'permalink_base': '/active/'},
            'disabled': {'enabled': False}}))
        cls.write('data/verses/active.yml', yaml.safe_dump({
            '_meta': {'sequence': ['verse-01', 'verse-02'], 'source': 'https://example.org/canonical',
                      'source_file': 'data/sources/original.txt',
                      'supporting_sections': [{'devanagari': 'सहायक संस्कृत पाठ'}]},
            'verse-01': {'source_number': '१', 'source_lines': [29, 30], 'source_section': 'दोहा',
                         'devanagari': 'Canonical variant must not replace the published text'},
            'verse-02': {'source_number': '२', 'source_lines': [31, 32], 'source_section': 'दोहा'}}))
        cls.write('_data/chalisa-learning.json', json.dumps({
            'repository': 'example/guide', 'revision': 'a' * 40, 'title': 'Guide',
            'credit': 'Guide authors', 'license': 'CC BY-SA 4.0',
            'license_url': 'https://creativecommons.org/licenses/by-sa/4.0/',
            'chapters': [{'number': 1, 'slug': 'published', 'question': 'What?', 'status': 'published'},
                         {'number': 2, 'slug': 'planned', 'question': 'Later?', 'status': 'in-development'}]}))
        cls.write('_layouts/verse.html', '''<!doctype html><html><head>
{% for lang in page.agentic_exports %}<link rel="alternate" href="{{ lang[1].json }}"><link rel="alternate" href="{{ lang[1].markdown }}">{% endfor %}
</head><body><h1>{{ page.title_en }}</h1>
<h2 id="original-text">Original</h2><div data-lang="en"><h2 id="transliteration">Roman</h2></div>
<h2 id="word-meanings">Words</h2><h2 id="literal-translation">Literal</h2>
<h2 id="interpretive-meaning">Interpretation</h2><h2 id="story">Story</h2>
<h2 id="practical-application">Application</h2>{{ content }}</body></html>''')
        cls.write('_layouts/learning.html', '{{ content }}')
        cls.write('content/404.html', (ROOT / 'content/404.html').read_text())
        data = {'layout': 'verse', 'collection_key': 'active', 'permalink': '/active/verse-01/',
                'title_en': 'A title', 'title_hi': 'शीर्षक', 'verse_number': 'Verse One',
                'devanagari': 'जय राम', 'transliteration': 'jaya rāma',
                'literal_translation': {'en': 'Exact {{ site.title }} <b>literal</b>', 'hi': 'हिंदी अर्थ'},
                'word_meanings': [{'word': 'जय', 'roman': 'jaya', 'meaning': {'en': 'Hail', 'hi': 'जय'}},
                                  {'word': 'राम', 'roman': 'rāma', 'meaning': 'Rama'}],
                'generation': {'provider': 'fixture', 'api_key': 'DO_NOT_EXPORT_SECRET'},
                'image': '/images/missing.png'}
        cls.published = data
        cls.write_doc('_verses/active/verse-01.md', data)
        cls.write_doc('_verses/active/draft.md', {**data, 'permalink': '/draft/', 'published': False})
        cls.write_doc('_verses/active/scheduled.md', {**data, 'permalink': '/scheduled/', 'date': '2099-01-01'})
        cls.write_doc('_verses/disabled/hidden.md', {**data, 'collection_key': 'disabled', 'permalink': '/hidden/'})
        cls.write_doc('_learning/01-published.md', {'layout': 'learning', 'part': 1, 'title': 'Published',
                      'permalink': '/chalisa/learn/published/', 'source_file': 'chapters/01.md'},
                      '## My question\n\n[Read a verse](/active/verse-01/)\n\n[Source](https://example.org/source)\n')
        cls.write_doc('_learning/02-planned.md', {'layout': 'learning', 'part': 2,
                      'permalink': '/chalisa/learn/planned/'}, 'UNFINISHED PRIVATE DRAFT')
        cls.write_doc('source-context.md', {'permalink': '/source-context/'},
                      "{{ site.data.canonical_source_metadata.active.supporting_sections[0].devanagari }}")
        cls.build()

    @classmethod
    def tearDownClass(cls):
        cls.temp.cleanup()

    @classmethod
    def write(cls, path, content):
        (cls.root / path).write_text(content)

    @classmethod
    def write_doc(cls, path, data, body=''):
        cls.write(path, '---\n' + yaml.safe_dump(data, allow_unicode=True) + '---\n' + body)

    @classmethod
    def build(cls, *args):
        subprocess.run(['bundle', 'exec', 'jekyll', 'build', '--source', str(cls.root),
                        '--destination', str(cls.site), *args], cwd=ROOT, check=True,
                       capture_output=True, text=True, timeout=60, env=os.environ.copy())

    def record(self, path):
        return json.loads((self.site / 'content/v1' / path).read_text())

    def test_filters_unpublished_disabled_future_and_planned_content(self):
        inventory = self.record('collections/active.json')
        self.assertEqual(inventory['published_entries'], 1)
        self.assertEqual(inventory['canonical_entries'], 2)
        self.assertFalse(inventory['coverage_complete'])
        self.assertEqual(inventory['entries'][0]['id'], 'active/verse-01')
        self.assertEqual(inventory['canonical_inventory'][1]['canonical_url'], None)
        self.assertFalse((self.site / 'content/v1/collections/disabled.json').exists())
        self.assertEqual(self.record('index.json')['decoded']['published_chapters'], 1)
        self.assertFalse((self.site / 'content/v1/en/decoded/planned.json').exists())
        self.assertNotIn('planned', (self.site / 'sitemap.xml').read_text())

    def test_language_identity_and_raw_formats(self):
        en = self.record('en/verses/active/verse-01.json')
        hi = self.record('hi/verses/active/verse-01.json')
        self.assertEqual(en['source']['text'], self.published['devanagari'])
        self.assertIsNone(en['source']['language'])
        self.assertIsNone(en['transliteration']['scheme'])
        self.assertEqual(en['position'], 1)  # Canonical sequence, not legacy display text.
        self.assertEqual(en['canonical_url'], 'https://example.test/sample/active/verse-01/')
        self.assertEqual(en['content']['literal_translation'], self.published['literal_translation']['en'])
        self.assertEqual(hi['content']['literal_translation'], 'हिंदी अर्थ')
        self.assertNotIn('DO_NOT_EXPORT_SECRET', json.dumps(en))
        self.assertIsNone(en['media']['image'])
        markdown = (self.site / 'content/v1/en/verses/active/verse-01.md').read_text()
        self.assertTrue(markdown.startswith('# A title'))
        self.assertIn('{{ site.title }}', markdown)
        self.assertNotIn('<h1', markdown)
        chapter = self.record('en/decoded/published.json')
        self.assertEqual(chapter['related_verses'], ['https://example.test/sample/active/verse-01/'])
        self.assertEqual(chapter['references'], ['https://example.org/source'])
        self.assertEqual(chapter['sections']['my-question'],
                         'https://example.test/sample/chalisa/learn/published/#my-question')
        self.assertEqual(chapter['provenance']['source_repository'], 'example/guide')
        self.assertEqual(chapter['provenance']['source_revision'], 'a' * 40)
        self.assertEqual(chapter['provenance']['attribution'], 'Guide authors')
        self.assertEqual(chapter['provenance']['content_license'], 'CC BY-SA 4.0')

    def test_collection_pages_can_render_preserved_canonical_supporting_text(self):
        self.assertIn('सहायक संस्कृत पाठ', (self.site / 'source-context/index.html').read_text())

    def test_canonical_fallback_preserves_published_text_and_metadata(self):
        record = self.record('en/verses/active/verse-01.json')
        self.assertEqual(record['source']['text'], self.published['devanagari'])
        self.assertEqual(record['source']['printed_reference'], '१')
        self.assertEqual(record['source']['source_lines'], [29, 30])
        self.assertEqual(record['source']['source_section'], 'दोहा')
        self.assertEqual(record['source']['reference'], 'https://example.org/canonical')
        self.assertEqual(record['source']['definitive_file'], 'data/sources/original.txt')

    def test_scalar_gloss_is_english_only_and_citations_target_visible_section(self):
        en = self.record('en/verses/active/verse-01.json')
        hi = self.record('hi/verses/active/verse-01.json')
        self.assertEqual(en['content']['word_meanings'][1]['meaning'], 'Rama')
        self.assertEqual(hi['content']['word_meanings'][1],
                         {'word': 'राम', 'roman': 'rāma', 'meaning': None})
        self.assertEqual(hi['content']['word_meanings'][0]['meaning'], 'जय')
        self.assertTrue(hi['sections']['transliteration'].endswith('?lang=en#transliteration'))
        self.assertTrue(hi['sections']['literal-translation'].endswith('?lang=hi#literal-translation'))

    def test_production_discovery_preserves_default_access(self):
        robots = (self.site / 'robots.txt').read_text()
        self.assertEqual(robots, 'Sitemap: https://example.test/sample/sitemap.xml\n')
        self.assertNotIn('noindex', (self.site / '_headers').read_text())
        self.assertIn('application/json', (self.site / '_headers').read_text())
        self.assertIn('text/markdown', (self.site / '_headers').read_text())
        self.assertIn('Content not found', (self.site / 'content/404.html').read_text())

    def test_zz_new_pages_and_preview_builds_update_automatically(self):
        self.write_doc('_verses/active/verse-02.md', {**self.published,
                       'permalink': '/active/verse-02/', 'literal_translation': {'en': 'New English only'},
                       'source_number': 'page override', 'source_lines': [90, 91], 'source_section': 'page section',
                       'word_meanings': []})
        self.write('_preview.yml', 'agentic_preview: true\n')
        self.build('--config', str(self.root / '_config.yml') + ',' + str(self.root / '_preview.yml'))
        inventory = self.record('collections/active.json')
        self.assertEqual(inventory['published_entries'], 2)
        self.assertTrue(inventory['coverage_complete'])
        self.assertEqual(set(inventory['entries'][1]['languages']), {'en'})
        source = self.record('en/verses/active/verse-02.json')['source']
        self.assertEqual(source['printed_reference'], 'page override')
        self.assertEqual(source['source_lines'], [90, 91])
        self.assertEqual(source['source_section'], 'page section')
        self.assertFalse((self.site / 'content/v1/hi/verses/active/verse-02.json').exists())
        self.assertIn('Disallow: /', (self.site / 'robots.txt').read_text())
        self.assertIn('X-Robots-Tag: noindex', (self.site / '_headers').read_text())
