#!/usr/bin/env python3
"""Validate the reviewed Hanuman–Bhima index; optionally rebuild its embeddings.

No generative model is called. Run in the project venv; --embed additionally
requires the OpenAI SDK and OPENAI_API_KEY. Existing vectors survive failed calls.
"""
import argparse
from datetime import datetime, timezone
import hashlib
import json
import math
import os
from pathlib import Path

import yaml

from source_text import source_lines

ROOT = Path(__file__).resolve().parents[1]
KEY = 'mahabharata-vana-parva-hanuman'
MODEL = 'text-embedding-3-small'
INDEX = ROOT / 'data/puranic-index' / f'{KEY}.yml'
VECTORS = ROOT / 'data/embeddings/puranic' / f'{KEY}.json'


def digest(text):
    return hashlib.sha256(text.encode('utf-8')).hexdigest()


def input_text(episode):
    # Matches the SDK's episode embedding input convention.
    return f"{episode['summary_en']} {episode['summary_hi']}".strip()


def load_reviewed_index():
    index = yaml.safe_load(INDEX.read_text())
    meta = index['_meta']
    source = ROOT / 'data/sources' / meta['source_file']
    text = source.read_text()
    if digest(text) != meta['source_sha256']:
        raise ValueError('Source changed: review the section inventory and episode evidence first')
    lines = dict(source_lines(text))
    sections = {}
    for section in meta['sections']:
        start, end = section['line_start'], section['line_end']
        excerpt = '\n'.join(lines[n] for n in range(start, end + 1))
        if not excerpt.startswith('SECTION ' + section['section'] + '\n') or digest(excerpt) != section['sha256']:
            raise ValueError('Section boundary or text changed: ' + section['section'])
        sections[section['url']] = (section, excerpt)
    ids = set()
    for episode in index['episodes']:
        if episode['id'] in ids:
            raise ValueError('Duplicate episode: ' + episode['id'])
        ids.add(episode['id'])
        citation = episode['source']
        section, excerpt = sections[citation['url']]
        expected = f"Vana Parva, Section {section['section']} ({section['number']}), Ganguli translation"
        if (citation['sarga'] != expected or citation['book'] != meta['source_name']
                or any(citation[k] != section[k] for k in ['line_start', 'line_end'])
                or not episode.get('evidence') or episode['evidence'] not in excerpt):
            raise ValueError('Unverified citation/evidence: ' + episode['id'])
        if not episode['summary_en'].strip() or not episode['summary_hi'].strip():
            raise ValueError('Missing bilingual summary: ' + episode['id'])
    if len(ids) != meta['episode_count'] or meta['embedding_model'] != MODEL:
        raise ValueError('Episode count or approved embedding model differs')
    return index


def validate_vectors(data, index):
    episodes = index['episodes']
    if data['model'] != MODEL or data['source_sha256'] != index['_meta']['source_sha256']:
        raise ValueError('Wrong embedding model or source revision')
    records = data['episodes']
    if [e['id'] for e in records] != [e['id'] for e in episodes]:
        raise ValueError('Embedding IDs/order differ from reviewed episodes')
    for episode, record in zip(episodes, records):
        vector = record['embedding']
        if record['input_sha256'] != digest(input_text(episode)):
            raise ValueError('Stale summary embedding: ' + episode['id'])
        if (len(vector) != 1536 or not all(isinstance(v, (int, float)) and math.isfinite(v) for v in vector)
                or not any(vector)):
            raise ValueError('Invalid embedding: ' + episode['id'])


def embed(index):
    from openai import OpenAI

    client = OpenAI(api_key=os.environ['OPENAI_API_KEY'])
    response = client.embeddings.create(model=MODEL, input=[input_text(e) for e in index['episodes']])
    returned = sorted(response.data, key=lambda item: item.index)
    if [item.index for item in returned] != list(range(len(index['episodes']))):
        raise ValueError('Incomplete embedding response; existing file retained')
    data = {'model': MODEL, 'generated_at': datetime.now(timezone.utc).isoformat(),
            'source_sha256': index['_meta']['source_sha256'],
            'episodes': [{'id': e['id'], 'input_sha256': digest(input_text(e)), 'embedding': item.embedding}
                         for e, item in zip(index['episodes'], returned)]}
    validate_vectors(data, index)
    VECTORS.parent.mkdir(parents=True, exist_ok=True)
    temporary = VECTORS.with_suffix('.json.tmp')
    temporary.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')) + '\n')
    temporary.replace(VECTORS)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--embed', action='store_true', help='Rebuild vectors using the approved OpenAI model')
    args = parser.parse_args()
    index = load_reviewed_index()
    if args.embed:
        embed(index)
    validate_vectors(json.loads(VECTORS.read_text()), index)
    print(f"Validated six source sections and {len(index['episodes'])} reviewed episodes with matching embeddings")


if __name__ == '__main__':
    main()
