#!/usr/bin/env python3
"""Preserve the selected five-gem Hanuman hymn and its sixth concluding verse."""
from pathlib import Path
import re
import unicodedata

import yaml

from source_text import source_lines

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'data/sources/hanumat-pancharatnam.txt'
OUTPUT = ROOT / 'data/verses/hanumat-pancharatnam.yml'
TITLE = 'श्रीहनुमत् पञ्चरत्नम्'
COLOPHON = 'इति श्रीमच्छङ्करभगवतः कृतौ हनुमत्पञ्चरत्नं सम्पूर्णम् ॥'
NUMBER = re.compile(r'॥\s*([०-९]+)॥$')
LINE_COUNTS = [2] * 5 + [4]


def is_sanskrit_line(line):
    body = NUMBER.sub('', line)
    return (any('\u0900' <= char <= '\u097f' and unicodedata.category(char).startswith('L') for char in body)
            and all(char in ' ।॥-' or ('\u0900' <= char <= '\u097f' and unicodedata.category(char).startswith(('L', 'M'))) for char in body))


def parse_text(text):
    rows = [(n, line) for n, line in source_lines(text) if line.strip()]
    if not rows or rows[0][1] != TITLE or rows[-1][1] != COLOPHON:
        raise ValueError('Expected the selected title and closing colophon')
    verses, pending = {}, []
    for number, line in rows[1:-1]:
        pending.append((number, line))
        match = NUMBER.search(line)
        if not match:
            continue
        position = len(verses) + 1
        if position > 6 or int(match[1]) != position or len(pending) != LINE_COUNTS[position - 1]:
            raise ValueError(f'Source line {number}: unexpected verse number or line count')
        if any(not is_sanskrit_line(value) for _, value in pending):
            raise ValueError(f'Source line {number}: unexpected non-Sanskrit material')
        verses[f'shloka-{position:02d}'] = {
            'devanagari': '\n'.join(value for _, value in pending),
            'verse_type': 'shloka', 'source_number': match[1],
            'section': 'principal' if position <= 5 else 'phalashruti',
            'source_lines': [pending[0][0], pending[-1][0]],
        }
        pending = []
    if pending or len(verses) != 6:
        raise ValueError('Expected five principal verses and the complete sixth concluding verse')
    return {
        '_meta': {
            'collection': 'hanumat-pancharatnam',
            'source': 'https://sanskritdocuments.org/doc_hanumaana/hanumatpancha.html',
            'source_file': 'data/sources/hanumat-pancharatnam.txt',
            'source_attribution': 'Traditionally attributed to Adi Shankaracharya; selected source colophon names Shankara Bhagavat',
            'description': 'Five Sanskrit verses on Hanuman and a sixth concluding verse describing the fruit of recitation',
            'counts': {'shloka': 6},
            'section_counts': {'principal': 5, 'phalashruti': 1},
            'nonverse': [{'kind': kind, 'text': line, 'source_lines': [n, n]}
                        for kind, (n, line) in [('title', rows[0]), ('colophon', rows[-1])]],
            'sequence': list(verses),
        }, **verses,
    }


def parse_hanumat_pancharatnam(input_file=SOURCE, output_file=OUTPUT):
    data = parse_text(Path(input_file).read_text(encoding='utf-8'))
    Path(output_file).write_text(
        '# Parsed from the selected definitive Hanumat Pancharatnam source.\n\n' +
        yaml.safe_dump(data, allow_unicode=True, sort_keys=False, width=1000), encoding='utf-8')
    return data


if __name__ == '__main__':
    data = parse_hanumat_pancharatnam()
    print(f'Parsed {len(data["_meta"]["sequence"])} verses: {OUTPUT}')
