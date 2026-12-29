#!/usr/bin/env python3
"""Parse the selected edition without mixing dialogue, kavacham and ritual material."""
from pathlib import Path
import hashlib
import re
import yaml
from source_text import source_lines

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'data/sources/panchmukhi-hanuman-kavacham.txt'
OUTPUT = ROOT / 'data/verses/panchmukhi-hanuman-kavacham.yml'
NUMBER = re.compile(r'॥\s*([०-९]+)॥$')
DIALOGUE_LINES = [2, 3, 2, 2, 2, 1, 2, 2, 2, 2, 2, 2, 3, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 3]
MAIN_LINES = [2] * 11 + [5, 2, 4] + [2] * 7
SPEAKERS = {'श्रीपार्वत्युवाच ।', 'श्रीशिव उवाच ।'}
OPENING = ['॥ श्रीगणेशाय नमः ॥', '॥ श्रीउमामहेश्वराभ्यां नमः ॥',
           '॥ श्रीसीतारामचन्द्राभ्यां नमः ॥', '॥ श्रीपञ्चवदनायाञ्जनेयाय नमः ॥',
           'अथ श्रीपञ्चमुखहनुमत्कवचप्रारम्भः ॥']
COLOPHON = '॥ इति श्रीसुदर्शनसंहितायां श्रीरामचन्द्रसीताप्रोक्तं\nश्रीपञ्चमुखहनुमत्कवचं सम्पूर्णम् ॥'
RITUAL_BOUNDARIES = [
    ('five-face-mantras', 'ॐ हरिमर्कटाय स्वाहा ।'),
    ('viniyoga', 'ॐ अस्य श्री पञ्चमुखहनुमन्मन्त्रस्य श्रीरामचन्द्र'),
    ('karanyasa', 'ॐ अञ्जनासुताय अङ्गुष्ठाभ्यां नमः ।'),
    ('anganyasa', 'ॐ अञ्जनासुताय हृदयाय नमः ।'),
    ('dhyana', 'अथ ध्यानम् ।'),
    ('mantras', 'अथ मन्त्रः ।'),
]


def parse_text(text):
    raw = text.splitlines()
    rows = [(n, value) for n, value in source_lines(text) if value.strip()]
    if any(any(not ('\u0900' <= char <= '\u097f' or char in ' -\u200c\u200d') for char in value) for _, value in rows):
        raise ValueError('Unexpected non-Sanskrit material outside source metadata')
    records, main, supporting, order = {}, {}, [], []

    def record(key, subset, kind, section, number=None):
        if not subset or key in records:
            raise ValueError('Missing or duplicate source section')
        ritual_lines = {'opening-viniyoga': 5, 'ritual-five-face-mantras': 11, 'ritual-viniyoga': 5,
                        'ritual-karanyasa': 7, 'ritual-anganyasa': 8, 'ritual-dhyana': 5, 'ritual-mantras': 37}
        if section == 'ritual' and len(subset) != ritual_lines[key]:
            raise ValueError(f'Incomplete or expanded ritual section: {key}')
        first, last = subset[0][0], subset[-1][0]
        value = {'id': key, 'kind': kind, 'section': section,
                 'devanagari': '\n'.join(raw[first - 1:last]), 'source_lines': [first, last]}
        if number is not None:
            value.update(verse_type='shloka', source_number=number)
        records[key] = value
        order.append(key)
        if section == 'kavacham' and number is not None:
            main[key] = {k: v for k, v in value.items() if k not in ('id', 'kind')}
        else:
            supporting.append(value)

    def unique_index(prefix):
        found = [i for i, (_, value) in enumerate(rows) if value.startswith(prefix)]
        if len(found) != 1:
            raise ValueError(f'Expected exactly one section boundary: {prefix}')
        return found[0]

    if [value for _, value in rows[:5]] != OPENING:
        raise ValueError('Missing or unexpected opening invocations/title')
    for i in range(5):
        record(f'opening-{i + 1:02d}', rows[i:i + 1], 'heading' if i == 4 else 'invocation', 'opening')

    first_viniyoga = unique_index('ॐ श्री पञ्चवदनायाञ्जनेयाय नमः । ॐ अस्य श्री')
    main_start = unique_index('अथ ध्यानं प्रवक्ष्यामि')
    ritual_start = unique_index(RITUAL_BOUNDARIES[0][1])
    fruits_start = unique_index('इदं कवचं पठित्वा तु महाकवचं पठेन्नरः ।')
    colophon_start = unique_index('॥ इति श्रीसुदर्शनसंहितायां')
    if not 5 < first_viniyoga < main_start < ritual_start < fruits_start < colophon_start:
        raise ValueError('Source sections out of order')

    def numbered(subset, section, expected, allow_speakers=False):
        pending, position, speaker_count = [], expected[0], 0
        for n, value in subset:
            if value in SPEAKERS:
                if not allow_speakers or pending:
                    raise ValueError(f'Source line {n}: unexpected speaker boundary')
                speaker_count += 1
                record(f'speaker-{speaker_count:02d}', [(n, value)], 'speaker', section)
                continue
            pending.append((n, value))
            match = NUMBER.search(value)
            if match:
                if int(match[1]) != position or position > expected[1]:
                    raise ValueError(f'Source line {n}: missing or out-of-order printed number')
                line_counts = DIALOGUE_LINES if section == 'introductory-dialogue' else MAIN_LINES
                if len(pending) != line_counts[position - 1]:
                    raise ValueError(f'Source line {n}: incomplete or expanded numbered verse')
                key = f'{"dialogue" if section == "introductory-dialogue" else "shloka"}-{position:02d}'
                record(key, pending, 'numbered-verse', section, match[1])
                position += 1
                pending = []
        if pending or position != expected[1] + 1:
            raise ValueError(f'Incomplete {section} numbered sequence')

    numbered(rows[5:first_viniyoga], 'introductory-dialogue', (1, 28), True)
    record('opening-viniyoga', rows[first_viniyoga:main_start], 'viniyoga-and-speaker', 'ritual')
    numbered(rows[main_start:ritual_start], 'kavacham', (1, 14))
    boundaries = [(kind, unique_index(prefix)) for kind, prefix in RITUAL_BOUNDARIES]
    if [index for _, index in boundaries] != sorted(index for _, index in boundaries):
        raise ValueError('Ritual sections out of order')
    for i, (kind, index) in enumerate(boundaries):
        end = boundaries[i + 1][1] if i + 1 < len(boundaries) else fruits_start
        if any(NUMBER.search(value) for _, value in rows[index:end]):
            raise ValueError('Unexpected numbered verse inside an unnumbered ritual section')
        record(f'ritual-{kind}', rows[index:end], kind, 'ritual')
    numbered(rows[fruits_start:colophon_start], 'kavacham', (15, 21))
    if '\n'.join(value for _, value in rows[colophon_start:]) != COLOPHON:
        raise ValueError('Missing or unexpected closing colophon/material')
    record('colophon', rows[colophon_start:], 'colophon', 'closing')
    return {'_meta': {
        'collection': 'panchmukhi-hanuman-kavacham',
        'source': 'https://sanskritdocuments.org/doc_hanumaana/panchamukha.html',
        'source_file': str(SOURCE.relative_to(ROOT)),
        'source_body_sha256': hashlib.sha256('\n'.join(value for _, value in source_lines(text)).encode()).hexdigest(),
        'source_attribution': 'Traditional; selected source colophon identifies Sudarshana Samhita',
        'description': 'Twenty-one numbered kavacham verses; dialogue and ritual sections preserved separately',
        'publication_scope': 'Owner-selected 21 main numbered verses; dialogue and ritual sections preserved separately',
        'counts': {'shloka': 21},
        'supporting_counts': {'dialogue_verses': 28, 'ritual_sections': 7},
        'supporting_sections': supporting,
        'source_sequence': order,
        'sequence': list(main),
    }, **main}


def parse_panchmukhi(input_file=SOURCE, output_file=OUTPUT):
    data = parse_text(Path(input_file).read_text(encoding='utf-8'))
    Path(output_file).write_text(yaml.safe_dump(data, allow_unicode=True, sort_keys=False, width=1000), encoding='utf-8')
    return data


if __name__ == '__main__':
    data = parse_panchmukhi()
    print(f'Parsed {len(data["_meta"]["sequence"])} kavacham verses and preserved all supporting sections.')
