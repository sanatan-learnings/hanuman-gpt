#!/usr/bin/env python3
"""Preserve the seven numbered salutations in the selected Wikisource section."""
from pathlib import Path
import re

import yaml

from source_text import source_lines

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'data/sources/hanumat-vandana.txt'
OUTPUT = ROOT / 'data/verses/hanumat-vandana.yml'
URL = 'https://sa.wikisource.org/w/index.php?title=श्रीरामनामसंकीर्तनम्&oldid=338573'
TITLE = 'श्रीहनुमत्प्रणामः'
NUMBER = re.compile(r'॥ ([१-७])॥$')


def parse_text(text):
    rows = [(number, line) for number, line in source_lines(text) if line.strip()]
    if not rows or rows[0][1] != TITLE:
        raise ValueError('Expected the printed section heading')
    pending, verses = [], {}
    for number, line in rows[1:]:
        if not re.fullmatch(r'[\u0900-\u097f ]+', line):
            raise ValueError(f'Unexpected characters on source line {number}')
        pending.append((number, line))
        match = NUMBER.search(line)
        if not match:
            continue
        position = len(verses) + 1
        if int(match[1]) != position or len(pending) != (4 if position == 1 else 2):
            raise ValueError(f'Unexpected verse number or boundary on source line {number}')
        verses[f'shloka-{position:02d}'] = {
            'devanagari': '\n'.join(line for _, line in pending),
            'verse_type': 'shloka', 'source_number': match[1],
            'source_lines': [pending[0][0], number],
        }
        pending = []
    if pending or len(verses) != 7:
        raise ValueError('Expected seven complete numbered verses')
    return {'_meta': {
        'collection': 'hanumat-vandana', 'source': URL,
        'source_file': 'data/sources/hanumat-vandana.txt',
        'source_language': 'sa', 'source_text_license': 'CC-BY-SA-4.0',
        'source_attribution': 'Sanskrit Wikisource contributors, revision 338573',
        'nonverse': [{'kind': 'title', 'text': TITLE, 'source_lines': [rows[0][0], rows[0][0]]}],
        'counts': {'shloka': 7}, 'sequence': list(verses),
    }, **verses}


if __name__ == '__main__':
    data = parse_text(SOURCE.read_text(encoding='utf-8'))
    OUTPUT.write_text(yaml.safe_dump(data, allow_unicode=True, sort_keys=False), encoding='utf-8')
