"""Build the real background generator and verify reader/search/citation contracts."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest
from bs4 import BeautifulSoup
import yaml

ROOT = Path(__file__).resolve().parents[1]
KEY = 'mahabharata-vana-parva-hanuman'


class BackgroundPagesTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.temp = tempfile.TemporaryDirectory()
        cls.source = Path(cls.temp.name) / 'source'
        cls.output = Path(cls.temp.name) / 'site'
        for folder in ['_data', '_layouts', '_verses', '_learning', 'data/puranic-index', 'data/sources', 'data/embeddings/puranic']:
            (cls.source / folder).mkdir(parents=True)
        (cls.source / '_config.yml').write_text(yaml.safe_dump({'url': 'https://hanumanji.ai', 'baseurl': '', 'collections': {'verses': {'output': True}, 'learning': {'output': True}}}))
        (cls.source / '_data/collections.yml').write_text('{}')
        (cls.source / '_data/chalisa-learning.yml').write_text('chapters: []')
        shutil.copy(ROOT / '_data/embedding-providers.json', cls.source / '_data/embedding-providers.json')
        profiles = json.loads((ROOT / '_data/embedding-indexes.json').read_text())
        (cls.source / '_data/embedding-indexes.json').write_text(json.dumps(profiles))
        for profile in profiles.values():
            if profile['provider'] == 'bedrock-cohere':
                continue
            index = Path(profile['index_path'].lstrip('/'))
            manifest = json.loads((ROOT / index).read_text())
            entries = 'files' if 'files' in manifest else 'collections'
            entry = next(entry for entry in manifest[entries] if entry['collection'] == 'hanuman-stuti')
            path = entry['path']
            payload_path = Path(path.lstrip('/')) if path.startswith('/') else index.parent / path
            (cls.source / index).parent.mkdir(parents=True)
            shutil.copy(ROOT / payload_path, cls.source / payload_path)
            (cls.source / index).write_text(json.dumps({**manifest, entries: [entry]}))
        registry = yaml.safe_load((ROOT / '_data/references.yml').read_text())
        registry['references'] = [r for r in registry['references'] if r['id'] == KEY]
        (cls.source / '_data/references.yml').write_text(yaml.safe_dump(registry, allow_unicode=True))
        for folder, name in [('data', 'puranic-references.yml'), ('data/puranic-index', KEY + '.yml'),
                             ('data/sources', KEY + '.txt'), ('data/embeddings/puranic', KEY + '.json'),
                             ('data/embeddings/puranic', KEY + '-huggingface.json')]:
            shutil.copy(ROOT / folder / name, cls.source / folder / name)
        (cls.source / '_layouts/default.html').write_text('{{ content }}')
        for name in ['background.html', 'background-index.html']:
            shutil.copy(ROOT / '_layouts' / name, cls.source / '_layouts' / name)
        cls.build()

    @classmethod
    def build(cls, success=True):
        result = subprocess.run(['bundle', 'exec', 'jekyll', 'build', '--source', str(cls.source), '--destination', str(cls.output)],
                                cwd=ROOT, env=os.environ.copy(), capture_output=True, text=True, timeout=60)
        if success and result.returncode:
            raise RuntimeError(result.stdout + result.stderr)
        return result

    @classmethod
    def tearDownClass(cls):
        cls.temp.cleanup()

    def test_every_search_result_has_a_local_bilingual_reader_and_verified_records(self):
        rows = json.loads((self.output / 'assets/data/background-search.json').read_text())
        self.assertEqual(len(rows), 9)
        for row in rows:
            self.assertEqual(row['record_type'], 'background')
            self.assertTrue(row['url'].startswith('/background/' + KEY + '/'))
            reader = self.output / row['url'].strip('/') / 'index.html'
            page = BeautifulSoup(reader.read_text(), 'html.parser')
            self.assertIn(row['story_en'], page.get_text())
            self.assertIn(row['story_hi'], page.get_text())
            self.assertIn('editorial summary', page.get_text())
            self.assertIn('Kisari Mohan Ganguli', page.get_text())
            self.assertIn('Internet Sacred Text Archive', page.get_text())
            self.assertIn('Read the complete source section', page.select_one('details').get_text())
            local_id = row['url'].strip('/').split('/')[-1]
            for lang in ['en', 'hi']:
                record = json.loads((self.output / f'assets/data/background/{lang}/{KEY}/{local_id}.json').read_text())
                self.assertEqual(record['id'], f'background/{KEY}/{local_id}')
                self.assertEqual(record['language'], lang)
                self.assertEqual(record['summary'], row['story_' + lang])
                self.assertEqual(record['canonical_url'], 'https://hanumanji.ai' + row['url'])
                self.assertIn(record['original_excerpt'], page.get_text())

    def test_both_registered_embedding_spaces_are_exported_and_legacy_ocr_is_not(self):
        data = json.loads((self.output / f'assets/data/background/{KEY}.json').read_text())
        self.assertEqual({p['provider'] for p in data['embeddings']}, {'openai', 'huggingface'})
        for profile in data['embeddings']:
            self.assertEqual(len(profile['episodes']), 9)
            self.assertTrue(all(len(v['embedding']) == profile['dimensions'] for v in profile['episodes']))
        self.assertFalse((self.output / 'background/ananda-ramayan').exists())
        self.assertFalse((self.output / 'background/shiv-puran-part1').exists())

    def test_build_rejects_stale_embeddings(self):
        path = self.source / f'data/embeddings/puranic/{KEY}.json'
        saved = path.read_text()
        data = json.loads(saved)
        data['episodes'][0]['input_sha256'] = 'stale'
        try:
            path.write_text(json.dumps(data))
            self.assertNotEqual(self.build(success=False).returncode, 0)
        finally:
            path.write_text(saved)

    def test_guidance_indexes_keep_only_the_requested_language_and_model(self):
        profiles = json.loads((self.source / '_data/embedding-indexes.json').read_text())
        for profile in profiles.values():
            index = self.output / profile['index_path'].lstrip('/')
            for lang, other in [('en', 'hi'), ('hi', 'en')]:
                manifest_path = index.with_suffix(f'.{lang}.json')
                if profile['provider'] == 'bedrock-cohere':
                    self.assertFalse(manifest_path.exists())
                    continue
                manifest = json.loads(manifest_path.read_text())
                self.assertEqual(manifest['language'], lang)
                self.assertEqual(manifest['model'], profile['model'])
                self.assertEqual(len(manifest['files']), 1)
                path = manifest['files'][0]['path']
                self.assertTrue(path.endswith(f'.{lang}.json'))
                shard = json.loads((self.output / path.lstrip('/')).read_text())
                original = json.loads((index.parent / 'hanuman-stuti.json').read_text())
                self.assertEqual(shard['verses'], original['verses'][lang])
                bundle, = manifest['background']
                self.assertEqual([space['model'] for space in bundle['embeddings']], [profile['model']])
                self.assertEqual(len(bundle['entries']), 9)
                for entry in bundle['entries']:
                    self.assertIn(f'story_{lang}', entry)
                    self.assertNotIn(f'story_{other}', entry)


if __name__ == '__main__':
    unittest.main()
