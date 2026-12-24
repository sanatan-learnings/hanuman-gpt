#!/usr/bin/env python3
"""Parse the selected four-verse Hanuman Stuti without altering its wording."""
from pathlib import Path
import re

import yaml

from source_text import source_lines

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'data/sources/hanuman-stuti.txt'
OUTPUT = ROOT / 'data/verses/hanuman-stuti.yml'
NUMBER = re.compile(r'॥\s*([०-९0-9]+)॥$')


def parse_text(text):
    lines = [(n, line.strip()) for n, line in source_lines(text) if line.strip()]
    if len(lines) != 10 or lines[0][1] != 'श्रीहनूमत्स्तुती' or lines[-1][1] != '॥ ॐ तत्सत् ॥':
        raise ValueError('Expected source title, four two-line verses and closing formula')
    verses = {}
    for number in range(1, 5):
        rows = lines[2 * number - 1:2 * number + 1]
        ending = NUMBER.search(rows[-1][1])
        if not ending or int(ending[1]) != number or NUMBER.search(rows[0][1]) or not rows[0][1].endswith('।'):
            raise ValueError(f'Source line {rows[0][0]}: expected two-line verse {number}')
        verses[f'shloka-{number:02d}'] = {
            'devanagari': '\n'.join(row[1] for row in rows),
            'verse_type': 'shloka', 'source_number': ending[1],
            'source_lines': [rows[0][0], rows[-1][0]],
        }
    return {
        '_meta': {
            'collection': 'hanuman-stuti',
            'source': 'https://sanskritdocuments.org/doc_hanumaana/hanumatstuti.html',
            'source_file': 'data/sources/hanuman-stuti.txt',
            'source_attribution': 'Ananda Ramayana, Manohara Kanda.13-8-11 (as attributed by the selected reference)',
            'description': 'Four Sanskrit verses centered on Hanuman’s twelve names',
            'counts': {'shloka': 4},
            'nonverse': [{'kind': kind, 'text': line, 'source_lines': [n, n]}
                        for kind, (n, line) in [('title', lines[0]), ('closing', lines[-1])]],
            'sequence': list(verses),
        }, **verses,
    }


def parse_hanuman_stuti(input_file=SOURCE, output_file=OUTPUT):
    data = parse_text(Path(input_file).read_text(encoding='utf-8'))
    Path(output_file).write_text(
        '# Parsed from the selected definitive Hanuman Stuti source.\n\n' +
        yaml.safe_dump(data, allow_unicode=True, sort_keys=False, width=1000), encoding='utf-8')
    return data


if __name__ == '__main__':
    data = parse_hanuman_stuti()
    print(f'Parsed {len(data["_meta"]["sequence"])} shlokas: {OUTPUT}')
