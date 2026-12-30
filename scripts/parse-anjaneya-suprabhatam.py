#!/usr/bin/env python3
"""Separate the opening material from the eleven numbered shlokas."""
from pathlib import Path
import re

from indic_transliteration import sanscript
import yaml

from source_text import source_lines


ROOT = Path(__file__).resolve().parents[1]
KEY = 'anjaneya-suprabhatam'
SOURCE = f'data/sources/{KEY}.txt'
URL = 'https://learn-sanskrit.org/stotras/hanuman/shrimadanjaneyasuprabhatam/'
NUMBER = re.compile(r'॥ ([०-९]+)॥$')


def parse_text(text):
    lines = [(number, line) for number, line in source_lines(text) if line.strip()]
    if len(lines) != 25 or any(not re.fullmatch(r'[\u0900-\u097f ]+', line) for _, line in lines):
        raise ValueError('Expected three opening lines and eleven two-line Sanskrit shlokas')
    if lines[0][1].count('नमः ।') != 2 or not lines[2][1].endswith('नमामि ॥'):
        raise ValueError('Expected opening salutations and meditation before the numbered hymn')

    verses = {}
    for position in range(1, 12):
        start = 3 + (position - 1) * 2
        (first_line, first), (last_line, last) = lines[start:start + 2]
        match = NUMBER.search(last)
        if NUMBER.search(first) or not match or int(match[1]) != position:
            raise ValueError(f'Expected the end of shloka {position} on source line {last_line}')
        verses[f'shloka-{position:02d}'] = {
            'devanagari': f'{first}\n{last}',
            'verse_type': 'shloka',
            'source_number': match[1],
            'source_lines': [first_line, last_line],
        }
    opening = []
    for kind, block in [('invocation', lines[:1]), ('meditation', lines[1:3])]:
        devanagari = '\n'.join(line for _, line in block)
        opening.append({
            'kind': kind,
            'text': devanagari,
            'transliteration': sanscript.transliterate(devanagari, sanscript.DEVANAGARI, sanscript.IAST),
            'source_lines': [block[0][0], block[-1][0]],
        })
    return {'_meta': {
        'collection': KEY,
        'source': URL,
        'source_file': SOURCE,
        'source_language': 'sa',
        'source_text_license': 'Public domain',
        'source_attribution': 'Traditional Sanskrit text as presented by Learn Sanskrit',
        'nonverse': opening,
        'counts': {'shloka': 11},
        'sequence': list(verses),
    }, **verses}


if __name__ == '__main__':
    canonical = parse_text((ROOT / SOURCE).read_text(encoding='utf-8'))
    (ROOT / f'data/verses/{KEY}.yml').write_text(
        yaml.safe_dump(canonical, allow_unicode=True, sort_keys=False, width=1000), encoding='utf-8'
    )
