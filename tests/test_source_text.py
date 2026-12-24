"""Shared metadata boundaries must never silently hide source passages."""

from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
from source_text import METADATA_END, METADATA_START, source_lines


class SourceTextTests(unittest.TestCase):
    def test_legacy_text_is_preserved_including_blank_and_unknown_lines(self):
        self.assertEqual(source_lines('title\n\nunknown text\n'),
                         [(1, 'title'), (2, ''), (3, 'unknown text')])

    def test_only_explicit_metadata_is_removed(self):
        text = f'{METADATA_START}\nSource: reference\nnotes । ॥\n{METADATA_END}\nश्लोक\n'
        self.assertEqual(source_lines(text), [(5, 'श्लोक')])

    def test_malformed_or_misplaced_blocks_fail(self):
        for text in (
            METADATA_START,
            METADATA_END,
            f'{METADATA_START}\n{METADATA_START}\n{METADATA_END}',
            f'verse\n{METADATA_START}\n{METADATA_END}',
            f'{METADATA_START}\n{METADATA_END}\n{METADATA_START}\n{METADATA_END}',
        ):
            with self.subTest(text=text), self.assertRaises(ValueError):
                source_lines(text)

    def test_sankat_reference_contains_only_eight_padas_outside_metadata(self):
        text = (ROOT / 'data/sources/sankat-mochan-hanumanashtak.txt').read_text(encoding='utf-8')
        lines = [line for _, line in source_lines(text) if line.strip()]
        self.assertEqual(lines[:2], ['॥ संकटमोचन हनुमानाष्टक ॥', 'मत्तगयन्द छन्द'])
        body = lines[2:]
        self.assertEqual(len(body), 32)
        for index, number in enumerate('१२३४५६७८'):
            self.assertTrue(body[index * 4 + 3].endswith(f'॥ {number} ॥'))
        self.assertFalse(any('Source:' in line or 'Editorial' in line for line in lines))
