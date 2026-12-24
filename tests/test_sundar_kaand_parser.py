"""Source fidelity and regressions for issue #14 (no API calls or generation)."""

import importlib.util
from pathlib import Path
import re
import tempfile
import unittest
import sys

import yaml

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
spec = importlib.util.spec_from_file_location('sundar_parser', ROOT / 'scripts/parse-sundar-kaand.py')
parser = importlib.util.module_from_spec(spec)
spec.loader.exec_module(parser)


class SundarKaandParserTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.source = parser.SOURCE.read_text(encoding='utf-8')
        cls.data = parser.parse_text(cls.source)
        cls.entries = {k: v for k, v in cls.data.items() if k != '_meta'}

    def by_reference(self, kind, number):
        return next(v for v in self.entries.values()
                    if v['verse_type'] == kind and v.get('source_number') == number)

    def test_every_source_line_is_accounted_for_once_in_order(self):
        source_lines = self.source.splitlines()
        locations = []
        for entry in [*self.entries.values(), *self.data['_meta']['nonverse']]:
            start, end = entry['source_lines']
            rows = [source_lines[n - 1].strip() for n in range(start, end + 1)
                    if source_lines[n - 1].strip()]
            locations.extend(n for n in range(start, end + 1) if source_lines[n - 1].strip())
            if 'devanagari' in entry:
                # Independent reconstruction: only markers and printed references
                # may be stripped; every other character must survive.
                rows[0] = re.sub(r'^(?:दोहा|दो०|दो|सोरठा|छंद|छं)\s*[-=–—]+\s*', '', rows[0])
                rows = [re.sub(r'॥[०-९0-9]+(?:\([कख]\))?॥$', '', row).strip() for row in rows]
                self.assertEqual(entry['devanagari'], '\n'.join(rows))
            else:
                self.assertEqual(entry['text'], '\n'.join(rows))
        self.assertEqual(sorted(locations), [n for n, line in enumerate(source_lines, 1) if line.strip()])
        verse_starts = [v['source_lines'][0] for v in self.entries.values()]
        self.assertEqual(verse_starts, sorted(verse_starts))

    def test_source_numbering_and_multipart_dohas(self):
        refs = [v['source_number'] for v in self.entries.values() if v['verse_type'] in {'doha', 'soratha'}]
        expected = []
        for n in range(1, 61):
            number = str(n).translate(str.maketrans('0123456789', '०१२३४५६७८९'))
            expected.extend([number + '(क)', number + '(ख)'] if n in {39, 49, 56} else [number])
        self.assertEqual(refs, expected)
        self.assertEqual(self.by_reference('soratha', '१२')['devanagari'].count('\n'), 1)
        for number in ('३९(ख)', '४९(ख)', '५६(ख)'):
            self.assertEqual(self.by_reference('doha', number)['devanagari'].count('\n'), 1)
        self.assertTrue(self.by_reference('doha', '२४')['devanagari'].startswith('कपि कें ममता पूँछ पर'))
        self.assertTrue(self.by_reference('doha', '६०')['devanagari'].startswith('सकल सुमंगल दायक'))

    def test_previously_dropped_chaupais(self):
        for line in (
            'तिन्हहि निपाति ताहि सन बाजा। भिरे जुगल मानहुँ गजराजा।',
            'जाकें बल बिरंचि हरि ईसा। पालत सृजत हरत दससीसा।',
            'धरइ जो बिबिध देह सुरत्राता। तुम्ह ते सठन्ह सिखावनु दाता।',
            'सुनत निसाचर मारन धाए। सचिवन्ह सहित बिभीषनु आए।',
            'सुनि सुग्रीव बहुरि तेहि मिलेऊ। कपिन्ह सहित रघुपति पहिं चलेऊ।',
            'नयन स्त्रवहि जलु निज हित लागी। जरैं न पाव देह बिरहागी।',
            'नाघि सिंधु हाटकपुर जारा। निसिचर गन बिधि बिपिन उजारा।',
            'जनकसुता रघुनाथहि दीजे। एतना कहा मोर प्रभु कीजे।',
        ):
            with self.subTest(line=line):
                self.assertEqual(sum(v['devanagari'] == line and v['verse_type'] == 'chaupai'
                                     for v in self.entries.values()), 1)

    def test_all_chhanda_stanzas_are_preserved(self):
        stanzas = [v for v in self.entries.values() if v['verse_type'] == 'chhanda']
        self.assertEqual([v['source_section'] for v in stanzas], [1, 1, 1, 2, 2, 3])
        self.assertEqual([len(v['devanagari'].splitlines()) for v in stanzas], [4] * 6)
        self.assertEqual(stanzas[-1]['devanagari'].splitlines()[-1],
                         'तजि सकल आस भरोस गावहि सुनहि संतत सठ मना॥')

    def test_published_ids_text_and_sequence_positions_are_unchanged(self):
        pages = sorted((ROOT / '_verses/sundar-kaand').glob('*.md'))
        original_ids = ({f'shloka-{n:02d}' for n in range(1, 4)}
                        | {f'chaupai-{n:02d}' for n in range(1, 31)}
                        | {'doha-01', 'doha-02'})
        self.assertTrue(original_ids <= {page.stem for page in pages})
        for page in pages:
            with self.subTest(page=page.name):
                frontmatter = yaml.safe_load(page.read_text(encoding='utf-8').split('---', 2)[1])
                self.assertEqual(self.data[page.stem]['devanagari'], frontmatter['devanagari'])
                self.assertEqual(self.data['_meta']['sequence'][frontmatter['verse_number'] - 1], page.stem)
                self.assertEqual(frontmatter['permalink'], f'/sundar-kaand/{page.stem}/')

    def test_marker_variants(self):
        for marker in ('दोहा-', 'दोहा – ', 'दो-', 'दो०=', 'दो०–', 'दो०—'):
            with self.subTest(marker=marker):
                mutated = self.source.replace('दोहा- हनूमान', marker + 'हनूमान', 1)
                data = parser.parse_text(mutated)
                self.assertEqual(data['doha-01'], self.data['doha-01'])

    def test_marked_metadata_is_excluded_with_original_line_numbers(self):
        prefix = ('--- BEGIN SOURCE METADATA ---\n'
                  'Notes: metadata containing । and ॥ is not verse text\n'
                  '--- END SOURCE METADATA ---\n')
        data = parser.parse_text(prefix + self.source)
        self.assertEqual(data['_meta']['sequence'], self.data['_meta']['sequence'])
        for verse_id, expected in self.entries.items():
            actual = dict(data[verse_id])
            self.assertEqual(actual.pop('source_lines'),
                             [n + 3 for n in expected['source_lines']])
            self.assertEqual(actual, {k: v for k, v in expected.items() if k != 'source_lines'})

    def test_transcription_artifacts_are_not_silently_corrected(self):
        parsed = '\n'.join(v['devanagari'] for v in self.entries.values())
        for artifact in ('देखेउँûमैं', 'गर्जéा'):
            self.assertIn(artifact, parsed)

    def test_unknown_lines_and_incomplete_structures_fail(self):
        for bad_source in (
            self.source.replace('श्लोक', 'unknown heading', 1),
            self.source.replace('दोहा- पुर रखवारे', 'unclassified source text\nदोहा- पुर रखवारे', 1),
            self.source.replace('जो संपति सिव रावनहि दीन्हि दिएँ दस माथ।\n', '', 1),
            self.source.replace('छंद- निज भवन', 'छंद- unknown\nनिज भवन', 1),
            self.source + '\nunknown trailing material\n',
            self.source.replace('(सुन्दरकाण्ड समाप्त)', ''),
        ):
            with self.subTest(source_tail=bad_source[-100:]):
                with self.assertRaisesRegex(ValueError, 'Source line'):
                    parser.parse_text(bad_source)

    def test_regeneration_is_deterministic_and_matches_checked_in_yaml(self):
        self.assertEqual(self.data, yaml.safe_load(parser.OUTPUT.read_text(encoding='utf-8')))
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory) / 'verses.yml'
            parser.parse_sundar_kaand(parser.SOURCE, output)
            first = output.read_bytes()
            parser.parse_sundar_kaand(parser.SOURCE, output)
            self.assertEqual(first, output.read_bytes())
            self.assertEqual(first, parser.OUTPUT.read_bytes())

    def test_failed_parse_does_not_overwrite_existing_output(self):
        with tempfile.TemporaryDirectory() as directory:
            source = Path(directory) / 'source.txt'
            output = Path(directory) / 'verses.yml'
            source.write_text(self.source + '\nunknown material\n', encoding='utf-8')
            output.write_text('previous valid output', encoding='utf-8')
            with self.assertRaises(ValueError):
                parser.parse_sundar_kaand(source, output)
            self.assertEqual(output.read_text(encoding='utf-8'), 'previous valid output')

    def test_totals_sequence_and_keys(self):
        self.assertEqual(self.data['_meta']['counts'],
                         {'shloka': 3, 'chaupai': 526, 'doha': 62, 'chhanda': 6, 'soratha': 1})
        self.assertEqual(len(self.entries), 598)
        sequence = self.data['_meta']['sequence']
        self.assertEqual(sequence, list(self.entries))
        self.assertEqual(len(sequence), len(set(sequence)))
        self.assertTrue(all(re.fullmatch(r'[a-z]+-\d+', k) for k in sequence))


if __name__ == '__main__':
    unittest.main()
