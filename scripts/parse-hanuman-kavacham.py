#!/usr/bin/env python3
"""Parse the selected Kavacham without normalizing its Sanskrit or numbering."""
from pathlib import Path
import re
import unicodedata

import yaml

from source_text import source_lines

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'data/sources/hanuman-kavacham.txt'
OUTPUT = ROOT / 'data/verses/hanuman-kavacham.yml'
NUMBER = re.compile(r'॥ ([0-9]+)$')
OPENING = 'अस्य श्री हनुमत् कवचस्तोत्रमहामन्त्रस्य वसिष्ठ ऋषिः अनुष्टुप् छन्दः श्री हनुमान् देवता मारुतात्मज इति बीजं अञ्जनासूनुरिति शक्तिः वायुपुत्र इति कीलकं हनुमत्प्रसाद सिद्ध्यर्थे जपे विनियोगः ॥'
CLOSING = 'इति श्री हनुमत् कवचम् ॥'
LINE_COUNTS = [4, 4] + [2] * 13 + [3, 4]


def is_sanskrit_line(line):
    body = NUMBER.sub('', line)
    categories = [unicodedata.category(char) if '\u0900' <= char <= '\u097f' else ''
                  for char in body]
    return (any(category.startswith('L') for category in categories)
            and all(char in ' ।॥' or category.startswith(('L', 'M'))
                    for char, category in zip(body, categories)))


def parse_text(text):
    rows = [(n, line) for n, line in source_lines(text) if line.strip()]
    if not rows or rows[0][1] != OPENING or rows[-1][1] != CLOSING:
        raise ValueError('Expected the selected opening viniyoga and closing colophon')
    verses, pending = {}, []
    for number, line in rows[1:-1]:
        pending.append((number, line))
        match = NUMBER.search(line)
        if not match:
            continue
        position = len(verses) + 1
        if position > 17 or int(match[1]) != position or len(pending) != LINE_COUNTS[position - 1]:
            raise ValueError(f'Source line {number}: unexpected verse number or line count')
        if any(not is_sanskrit_line(value) for _, value in pending):
            raise ValueError(f'Source line {number}: unexpected non-Sanskrit material')
        verses[f'shloka-{position:02d}'] = {
            'devanagari': '\n'.join(value for _, value in pending),
            'verse_type': 'shloka', 'source_number': match[1],
            'source_lines': [pending[0][0], pending[-1][0]],
        }
        pending = []
    if pending or len(verses) != 17:
        raise ValueError('Expected exactly 17 complete numbered verses')
    return {
        '_meta': {
            'collection': 'hanuman-kavacham',
            'source': 'https://shlokam.org/shloka/hanuman-kavacham.htm',
            'source_file': 'data/sources/hanuman-kavacham.txt',
            'description': 'The selected 17-verse Hanuman Kavacham; opening and colophon are separate',
            'counts': {'shloka': 17},
            'editorial_notes': 'Source readings including verse 10 are retained, not silently emended. Verse 17 also requires cautious interpretation.',
            'nonverse': [{'kind': kind, 'text': line, 'source_lines': [n, n]}
                        for kind, (n, line) in [('viniyoga', rows[0]), ('colophon', rows[-1])]],
            'sequence': list(verses),
        }, **verses,
    }


def parse_hanuman_kavacham(input_file=SOURCE, output_file=OUTPUT):
    data = parse_text(Path(input_file).read_text(encoding='utf-8'))
    Path(output_file).write_text(
        '# Parsed from the selected definitive Hanuman Kavacham source.\n\n' +
        yaml.safe_dump(data, allow_unicode=True, sort_keys=False, width=1000), encoding='utf-8')
    return data


if __name__ == '__main__':
    data = parse_hanuman_kavacham()
    print(f'Parsed {len(data["_meta"]["sequence"])} shlokas: {OUTPUT}')
