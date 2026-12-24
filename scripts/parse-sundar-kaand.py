#!/usr/bin/env python3
"""Parse the checked-in definitive Sundar Kaand text without dropping passages.

IDs count entries within each meter; source_number retains the printed reference.
Each multipart doha part is an entry. Each four-line chhanda stanza is an entry.
Unknown lines and incomplete structures fail before the output is written.
"""

from collections import Counter
from pathlib import Path
import re

import yaml
from source_text import source_lines

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'data/sources/sundar-kaand-wikipedia.txt'
OUTPUT = ROOT / 'data/verses/sundar-kaand.yml'
SOURCE_URL = 'https://hi.wikipedia.org/wiki/सुन्दरकाण्ड'
MARKER = re.compile(r'^(दोहा|दो०|दो|सोरठा|छंद|छं)\s*[-=–—]+\s*')
NUMBER = re.compile(r'॥(?P<number>[०-९0-9]+(?:\([कख]\))?)॥\s*$')
CLOSING = {
    'मासपारायण, चौबीसवाँ विश्राम',
    'इति श्रीमद्रामचरितमानसे सकलकलिकलुषविध्वंसने',
    'पञ्चमः सोपानः समाप्तः।',
    '(सुन्दरकाण्ड समाप्त)',
}


def clean_verse_line(line):
    """Strip only structural markers/numbers, keeping the source wording intact."""
    return NUMBER.sub('', MARKER.sub('', line.strip())).strip()


def parse_text(text):
    # Work with nonempty lines, retaining their original 1-based locations.
    lines = [(n, line.strip()) for n, line in source_lines(text)
             if line.strip()]
    verses = {}
    counts = Counter()
    nonverse = []
    i = 0

    def fail(message, index=None):
        index = i if index is None else index
        location = lines[index][0] if index < len(lines) else 'EOF'
        raise ValueError(f'Source line {location}: {message}')

    def add(kind, rows, section=None):
        counts[kind] += 1
        verse_id = f'{kind}-{counts[kind]:02d}'
        entry = {
            'devanagari': '\n'.join(clean_verse_line(line) for _, line in rows),
            'verse_type': kind,
            'source_lines': [rows[0][0], rows[-1][0]],
        }
        number = NUMBER.search(rows[-1][1])
        if number:
            entry['source_number'] = number['number']
        if section is not None:
            entry['source_section'] = section
        verses[verse_id] = entry

    def record_nonverse(kind):
        n, line = lines[i]
        nonverse.append({'kind': kind, 'source_lines': [n, n], 'text': line})

    # Accept the saved percent-encoded URL as well as a literal Devanagari URL.
    # Never silently skip arbitrary text before the invocations.
    if not lines or not re.fullmatch(r'Sunder Kaand Definitive Text from https://hi\.wikipedia\.org/wiki/\S+', lines[0][1]):
        fail('expected Wikipedia provenance header')
    record_nonverse('provenance')
    i += 1
    if i >= len(lines) or lines[i][1] != 'श्लोक':
        fail('expected श्लोक heading')
    record_nonverse('heading')
    i += 1
    for expected in range(1, 4):
        rows = lines[i:i + 4]
        if len(rows) != 4 or any(MARKER.match(line) for _, line in rows):
            fail('expected four-line opening shloka')
        number = NUMBER.search(rows[-1][1])
        if not number or int(number['number']) != expected:
            fail(f'expected opening shloka {expected}')
        add('shloka', rows)
        i += 4

    section = 0
    continuation = None
    while i < len(lines):
        n, line = lines[i]
        marker = MARKER.match(line)
        if line in CLOSING:
            break
        if continuation or (marker and marker[1] in {'दोहा', 'दो०', 'दो', 'सोरठा'}):
            kind = 'soratha' if marker and marker[1] == 'सोरठा' else 'doha'
            rows = lines[i:i + 2]
            if len(rows) != 2 or MARKER.match(rows[1][1]):
                fail('expected two-line doha/soratha')
            if any(not re.search(r'[।॥]', l) or l in CLOSING for _, l in rows):
                fail('expected verse text in both doha/soratha lines')
            number = NUMBER.search(rows[-1][1])
            if not number:
                fail('expected numbered doha/soratha ending')
            reference = number['number']
            if continuation and (marker or reference != continuation):
                fail(f'expected unmarked continuation {continuation}')
            add(kind, rows)
            continuation = (reference.replace('(क)', '(ख)')
                            if reference.endswith('(क)') else None)
            i += 2
            continue
        if marker and marker[1] in {'छंद', 'छं'}:
            section += 1
            # Source chhanda stanzas each have four lines. Numbering restarts
            # per section; the final section is an unnumbered four-line stanza.
            first = True
            while i < len(lines):
                if not first and (MARKER.match(lines[i][1]) or lines[i][1] in CLOSING):
                    break
                rows = lines[i:i + 4]
                if len(rows) != 4 or any(MARKER.match(l) or l in CLOSING for _, l in rows[1:]):
                    fail('expected four-line chhanda stanza')
                if any(NUMBER.search(l) for _, l in rows[:-1]):
                    fail('unexpected numbering inside chhanda stanza')
                if any(not re.search(r'[।॥]', l) for _, l in rows):
                    fail('expected verse text on every chhanda line')
                add('chhanda', rows, section=section)
                i += 4
                first = False
            continue
        # Chaupais are unmarked single source lines with two metrical halves.
        # Some saved lines use single danda at both boundaries.
        if not marker and not NUMBER.search(line) and re.fullmatch(r'.+।.+[।॥]', line):
            add('chaupai', [(n, line)])
            i += 1
            continue
        fail(f'unrecognized verse or structure: {line}')

    if continuation:
        fail(f'missing multipart doha continuation {continuation}')
    for expected in ('मासपारायण, चौबीसवाँ विश्राम',
                     'इति श्रीमद्रामचरितमानसे सकलकलिकलुषविध्वंसने',
                     'पञ्चमः सोपानः समाप्तः।', '(सुन्दरकाण्ड समाप्त)'):
        if i >= len(lines) or lines[i][1] != expected:
            fail(f'expected closing material: {expected}')
        record_nonverse('closing')
        i += 1
    if i != len(lines):
        fail('unexpected text after closing material')

    return {
        '_meta': {
            'collection': 'sundar-kaand',
            'source': SOURCE_URL,
            'source_file': 'data/sources/sundar-kaand-wikipedia.txt',
            'description': 'Sundar Kaand from Ramcharitmanas by Goswami Tulsidas',
            'counting': ('Each source chaupai line, opening shloka, two-line doha part, '
                         'soratha, and four-line chhanda stanza is one entry. '
                         'IDs count entries by meter; source_number preserves printed numbering. '
                         'Source wording, including apparent transcription artifacts, is unchanged.'),
            'counts': dict(counts),
            'nonverse': nonverse,
            'sequence': list(verses),
        },
        **verses,
    }


def parse_sundar_kaand(input_file=SOURCE, output_file=OUTPUT):
    data = parse_text(Path(input_file).read_text(encoding='utf-8'))
    rendered = '# Sundar Kaand - parsed from the checked-in definitive Wikipedia source\n\n'
    rendered += yaml.safe_dump(data, allow_unicode=True, sort_keys=False, width=1000)
    Path(output_file).write_text(rendered, encoding='utf-8')
    print(f'Parsed {len(data["_meta"]["sequence"])} entries: {data["_meta"]["counts"]}')
    print(f'Output: {output_file}')
    return data


if __name__ == '__main__':
    parse_sundar_kaand()
