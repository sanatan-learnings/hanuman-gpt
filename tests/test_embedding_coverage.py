"""Regression checks for missing collections/URLs in registered indexes (#41)."""
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('coverage_check', ROOT / 'scripts/check-embedding-coverage.py')
coverage = importlib.util.module_from_spec(spec)
spec.loader.exec_module(coverage)


class EmbeddingCoverageTests(unittest.TestCase):
    def test_openai_and_huggingface_cover_every_published_collection_and_language(self):
        # Bedrock coverage is explicitly deferred under #41.
        for provider in ('openai', 'huggingface'):
            with self.subTest(provider=provider):
                for report in coverage.audit_provider(ROOT, provider):
                    self.assertEqual(report['errors'], [])
                    self.assertTrue(report['complete'])

    def fixture(self, root, urls_by_language, include_collection=True):
        (root / '_data').mkdir()
        (root / '_verses/test').mkdir(parents=True)
        (root / '_data/collections.yml').write_text('test:\n  enabled: true\n')
        (root / '_verses/test/verse.md').write_text('---\nlayout: verse\npermalink: /test/verse/\n---\n')
        (root / '_verses/test/README.md').write_text('# This is not a verse page\n')
        profile = {'provider': 'fixture', 'model': 'fixture-model', 'dimensions': 2,
                   'index_path': '/index.json'}
        (root / '_data/embedding-indexes.json').write_text(json.dumps({'fixture': profile}))
        entry = {'collection': 'test', 'path': 'test.json',
                 'counts': {lang: len(urls) for lang, urls in urls_by_language.items()}}
        (root / 'index.json').write_text(json.dumps({'collections': [entry] if include_collection else []}))
        payload = {k: profile[k] for k in ('provider', 'model', 'dimensions')}
        payload['verses'] = {lang: [{'url': url} for url in urls] for lang, urls in urls_by_language.items()}
        (root / 'test.json').write_text(json.dumps(payload))

    def test_missing_entire_enabled_collection_fails(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            self.fixture(root, {'en': [], 'hi': []}, include_collection=False)
            report = coverage.audit_provider(root, 'fixture')[0]
            self.assertIn('test: missing collection', report['errors'])
            self.assertFalse(report['complete'])

    def test_missing_language_url_is_not_hidden_by_correct_english_coverage(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            self.fixture(root, {'en': ['/test/verse/'], 'hi': []})
            self.assertIn('test/hi: 1 missing published URL(s)',
                          coverage.audit_provider(root, 'fixture')[0]['errors'])

    def test_stale_and_duplicate_urls_fail_even_when_counts_match(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            self.fixture(root, {'en': ['/test/stale/', '/test/stale/'], 'hi': ['/test/verse/']})
            errors = coverage.audit_provider(root, 'fixture')[0]['errors']
            self.assertIn('test/en: duplicate indexed URLs', errors)
            self.assertIn('test/en: 1 missing published URL(s)', errors)
            self.assertIn('test/en: 1 indexed URL(s) have no published page', errors)


if __name__ == '__main__':
    unittest.main()
