#!/usr/bin/env python3
"""Preserve all seventeen numbered Marathi verses of the selected Maruti Stotram."""
from pathlib import Path
import re
import unicodedata
import yaml
from source_text import source_lines

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'data/sources/maruti-stotram.txt'
OUTPUT = ROOT / 'data/verses/maruti-stotram.yml'
TITLE = 'मारुति स्तोत्र'
COLOPHON = 'इति श्रीरामदासकृतं संकटनिरसनं मारुतिस्तोत्रं संपूर्णम् ॥'
NUMBER = re.compile(r'॥\s*([०-९]+)\s*॥$')


def parse_text(text):
    rows = [(n, line) for n, line in source_lines(text) if line.strip()]
    if not rows or rows[0][1] != TITLE or rows[-1][1] != COLOPHON:
        raise ValueError('Expected the selected title and separate closing colophon')
    verses, pending = {}, []
    for line_number, line in rows[1:-1]:
        if not any('\u0900' <= c <= '\u097f' for c in line) or any(
                c not in ' ।॥:' and not ('\u0900' <= c <= '\u097f' and unicodedata.category(c).startswith(('L', 'M', 'N')))
                for c in line):
            raise ValueError(f'Source line {line_number}: unclassified material')
        pending.append((line_number, line))
        match = NUMBER.search(line)
        if not match:
            if len(pending) >= 2:
                raise ValueError(f'Source line {line_number}: missing verse number')
            continue
        position = len(verses) + 1
        if len(pending) != 2 or position > 17 or int(match[1]) != position:
            raise ValueError(f'Source line {line_number}: unexpected number or verse boundary')
        verses[f'shloka-{position:02d}'] = {
            'devanagari': '\n'.join(value for _, value in pending),
            'verse_type': 'shloka', 'source_number': match[1],
            'section': 'principal' if position <= 13 else 'recitation-and-devotion',
            'source_lines': [pending[0][0], pending[-1][0]],
        }
        pending = []
    if pending or len(verses) != 17:
        raise ValueError('Expected all seventeen complete numbered verses')
    return {'_meta': {
        'collection': 'maruti-stotram',
        'source': 'https://chinfo.org/maruti-stotra-bhimrupi-maharudra/',
        'source_file': 'data/sources/maruti-stotram.txt',
        'source_attribution': 'Traditionally attributed to Samarth Ramdas; Chinmaya International Foundation reference',
        'source_language': 'mr',
        'description': 'Seventeen Marathi verses praising Hanuman Ji, also known as Bhimrupi Maharudra',
        'counts': {'shloka': 17},
        'nonverse': [{'kind': kind, 'text': row[1], 'source_lines': [row[0], row[0]]}
                     for kind, row in [('title', rows[0]), ('colophon', rows[-1])]],
        'sequence': list(verses),
    }, **verses}


def parse_maruti_stotram(input_file=SOURCE, output_file=OUTPUT):
    data = parse_text(Path(input_file).read_text(encoding='utf-8'))
    Path(output_file).write_text('# Parsed from the selected definitive Marathi source.\n\n' +
                              yaml.safe_dump(data, allow_unicode=True, sort_keys=False, width=1000), encoding='utf-8')
    return data


if __name__ == '__main__':
    data = parse_maruti_stotram()
    print(f'Parsed {len(data["_meta"]["sequence"])} Marathi verses: {OUTPUT}')
