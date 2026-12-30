#!/usr/bin/env python3
"""Parse the pinned Anjaneya namavali without changing its wording or order."""
from pathlib import Path
import re

import yaml

from source_text import source_lines

ROOT = Path(__file__).resolve().parents[1]
KEY = 'hanuman-ashtottara'
SOURCE = f'data/sources/{KEY}.txt'
URL = 'https://unpkg.com/hindu-devotional-texts@0.8.0/src/ashtottara/hanuman.ts'
ENTRY = re.compile(r'(\d+)\t(ॐ [\u0900-\u097f ]+ नमः)\t(oṃ [a-zāīūṛṝḷṅñṭḍṇśṣṃḥ ]+ namaḥ)')


def parse_text(text):
    entries = {}
    for line_number, line in source_lines(text):
        if not line.strip():
            continue
        match = ENTRY.fullmatch(line)
        position = len(entries) + 1
        if not match or int(match[1]) != position:
            raise ValueError(f'Expected numbered invocation {position} on source line {line_number}')
        entries[f'name-{position:02d}'] = {
            'devanagari': match[2],
            'transliteration': match[3],
            'verse_type': 'name',
            'source_number': match[1],
            'source_lines': [line_number, line_number],
        }
    if len(entries) != 108:
        raise ValueError('Expected exactly 108 numbered invocations')
    return {'_meta': {
        'collection': KEY,
        'source': URL,
        'source_file': SOURCE,
        'source_language': 'sa',
        'source_text_license': 'MIT',
        'source_attribution': 'Ishank Gupta and contributors to hindu-devotional-texts, v0.8.0',
        'counts': {'name': 108},
        'sequence': list(entries),
    }, **entries}


if __name__ == '__main__':
    canonical = parse_text((ROOT / SOURCE).read_text(encoding='utf-8'))
    (ROOT / f'data/verses/{KEY}.yml').write_text(
        yaml.safe_dump(canonical, allow_unicode=True, sort_keys=False, width=1000), encoding='utf-8'
    )
