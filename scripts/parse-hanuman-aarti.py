#!/usr/bin/env python3
"""Parse the selected twelve-couplet Aarti without inventing repeated refrains."""
from pathlib import Path
import re
import unicodedata
import yaml
from source_text import source_lines

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'data/sources/hanuman-aarti.txt'
OUTPUT = ROOT / 'data/verses/hanuman-aarti.yml'
TITLE = 'हनुमान् आरती'
NUMBER = re.compile(r'॥\s*([०-९]+)$')


def parse_text(text):
    rows = [(n, line) for n, line in source_lines(text) if line.strip()]
    if not rows or rows[0][1] != TITLE:
        raise ValueError('Expected the selected printed title')
    if len(rows) != 13:
        raise ValueError('Expected twelve complete single-line couplets and the title')
    verses = {}
    for position, (line_number, line) in enumerate(rows[1:], 1):
        match = NUMBER.search(line)
        if not match or int(match[1]) != position or line.count('।') != 1 or line.count('॥') != 1:
            raise ValueError(f'Source line {line_number}: invalid number or couplet boundary')
        if any(c not in ' ।॥-' and not ('\u0900' <= c <= '\u097f' and
               unicodedata.category(c).startswith(('L', 'M', 'N'))) for c in line):
            raise ValueError(f'Source line {line_number}: unclassified material')
        verses[f'pada-{position:02d}'] = {
            'devanagari': line, 'verse_type': 'pada', 'source_number': match[1],
            'section': 'refrain' if position == 1 else 'stanza',
            'source_page': 1 if position <= 5 else 2 if position <= 11 else 3,
            'source_lines': [line_number, line_number],
        }
    return {'_meta': {
        'collection': 'hanuman-aarti',
        'source': 'https://chinmayamissioncolumbus.org/wp-content/uploads/2021/05/Hanuman-Arati.pdf',
        'source_file': 'data/sources/hanuman-aarti.txt', 'source_language': 'hi',
        'source_attribution': 'Traditional; selected Chinmaya Mission Columbus reference names no author',
        'counts': {'pada': 12}, 'opening_refrain': 'pada-01',
        'repeated_refrains_printed': False,
        'nonverse': [{'kind': 'title', 'text': TITLE, 'source_lines': [rows[0][0], rows[0][0]]}],
        'sequence': list(verses),
    }, **verses}


def parse_hanuman_aarti(input_file=SOURCE, output_file=OUTPUT):
    data = parse_text(Path(input_file).read_text(encoding='utf-8'))
    Path(output_file).write_text('# Parsed from the visually checked definitive text.\n\n' +
                               yaml.safe_dump(data, allow_unicode=True, sort_keys=False, width=1000), encoding='utf-8')
    return data


if __name__ == '__main__':
    data = parse_hanuman_aarti()
    print(f'Parsed {len(data["_meta"]["sequence"])} couplets: {OUTPUT}')
