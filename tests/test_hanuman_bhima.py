"""Source boundaries, cited evidence and SDK-compatible reviewed episode vectors."""
import copy
import importlib.util
import json
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

import yaml

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
spec = importlib.util.spec_from_file_location('hanuman_bhima', ROOT / 'scripts/index-hanuman-bhima.py')
source = importlib.util.module_from_spec(spec)
spec.loader.exec_module(source)


class HanumanBhimaTests(unittest.TestCase):
    def setUp(self):
        self.index = source.load_reviewed_index()
        self.vectors = json.loads(source.VECTORS.read_text())

    def test_complete_selected_sections_exclude_metadata_and_page_furniture(self):
        text = (ROOT / 'data/sources' / self.index['_meta']['source_file']).read_text()
        body = '\n'.join(line for _, line in source.source_lines(text))
        self.assertEqual([line for line in body.splitlines() if line.startswith('SECTION ')],
                         ['SECTION CXLV', 'SECTION CXLVI', 'SECTION CXLVII',
                          'SECTION CXLVIII', 'SECTION CXLIX', 'SECTION CL'])
        self.assertIn('Source URLs:', text)
        self.assertNotIn('Source URLs:', body)
        self.assertNotIn('[paragraph continues]', body)
        self.assertNotIn('Buy USB', body)
        self.assertIn('Thou shouldst show kindness to all creatures', body)
        self.assertTrue(body.strip().endswith('Hanuman vanished at that spot."'))
        self.assertEqual([s['number'] for s in self.index['_meta']['sections']], list(range(145, 151)))
        self.assertEqual(len(self.index['episodes']), 9)

    def test_vectors_match_the_reviewed_source_and_summaries(self):
        source.validate_vectors(self.vectors, self.index)
        hf = json.loads(source.HF_VECTORS.read_text())
        source.validate_vectors(hf, self.index, source.HF_MODEL, 768)

    def test_wrong_model_stale_summary_incomplete_and_invalid_vectors_fail(self):
        def wrong_model(data):
            data['model'] = 'another-model'

        def stale(data):
            data['episodes'][0]['input_sha256'] = 'stale'

        def missing(data):
            data['episodes'].pop()

        def not_finite(data):
            data['episodes'][0]['embedding'][0] = float('nan')

        def wrong_dimension(data):
            data['episodes'][0]['embedding'].pop()

        for mutate in [wrong_model, stale, missing, not_finite, wrong_dimension]:
            with self.subTest(mutate=mutate.__name__):
                data = copy.deepcopy(self.vectors)
                mutate(data)
                with self.assertRaises(ValueError):
                    source.validate_vectors(data, self.index)

    def test_unmatched_evidence_and_cross_section_citations_fail(self):
        for field, value in [('evidence', 'not present in this source'),
                             ('sarga', 'Vana Parva, Section CL (150), Ganguli translation')]:
            data = copy.deepcopy(self.index)
            if field == 'evidence':
                data['episodes'][0][field] = value
            else:
                data['episodes'][0]['source'][field] = value
            with self.subTest(field=field), tempfile.TemporaryDirectory() as temp:
                path = Path(temp) / 'index.yml'
                path.write_text(yaml.safe_dump(data, allow_unicode=True))
                with patch.object(source, 'INDEX', path), self.assertRaises(ValueError):
                    source.load_reviewed_index()

    def test_published_connections_point_to_reviewed_episodes_and_registered_source(self):
        name = self.index['_meta']['source_name']
        episodes = {e['id']: e for e in self.index['episodes']}
        pages = []
        for path in (ROOT / '_verses/hanuman-chalisa').glob('*.md'):
            front = yaml.safe_load(path.read_text().split('---', 2)[1])
            for context in front.get('puranic_context', []):
                citations = [s for s in context.get('source_texts', []) if s['text'] == name]
                if not citations:
                    continue
                pages.append(path.stem)
                episode = episodes[context['id']]
                self.assertEqual(citations, [{'text': name, 'section': episode['source']['sarga'],
                                              'url': episode['source']['url']}])
                self.assertEqual(context['story_summary'], {'en': episode['summary_en'], 'hi': episode['summary_hi']})
                for field in ['title', 'theological_significance', 'practical_application']:
                    self.assertTrue(context[field]['en'])
                    self.assertTrue(context[field]['hi'])
        self.assertCountEqual(pages, ['chaupai-03', 'chaupai-06', 'chaupai-09', 'chaupai-32'])
        registry = yaml.safe_load((ROOT / '_data/references.yml').read_text())['references']
        record = next(r for r in registry if r['id'] == source.KEY)
        self.assertEqual(record['context_source_name'], name)
        self.assertEqual({l['url'] for l in record['links']}, {s['url'] for s in self.index['_meta']['sections']})
        enabled = yaml.safe_load((ROOT / 'data/puranic-references.yml').read_text())[source.KEY]
        self.assertTrue(enabled['enabled'])
        self.assertEqual(enabled['name'], name)


if __name__ == '__main__':
    unittest.main()
