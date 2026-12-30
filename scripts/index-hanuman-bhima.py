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
HF_MODEL = 'sentence-transformers/paraphrase-multilingual-mpnet-base-v2'
HF_REVISION = '4328cf26390c98c5e3c738b4460a05b95f4911f5'
HF_VECTORS = VECTORS.with_name(f'{KEY}-huggingface.json')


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


def validate_vectors(data, index, model=MODEL, dimensions=1536):
    episodes = index['episodes']
    if data['model'] != model or data['source_sha256'] != index['_meta']['source_sha256']:
        raise ValueError('Wrong embedding model or source revision')
    records = data['episodes']
    if [e['id'] for e in records] != [e['id'] for e in episodes]:
        raise ValueError('Embedding IDs/order differ from reviewed episodes')
    for episode, record in zip(episodes, records):
        vector = record['embedding']
        if record['input_sha256'] != digest(input_text(episode)):
            raise ValueError('Stale summary embedding: ' + episode['id'])
        if (len(vector) != dimensions or not all(isinstance(v, (int, float)) and math.isfinite(v) for v in vector)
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


def embed_huggingface(index, cache):
    from sentence_transformers import SentenceTransformer

    model = SentenceTransformer(HF_MODEL, device='cpu', revision=HF_REVISION,
                                cache_folder=cache, local_files_only=True, trust_remote_code=False,
                                model_kwargs={'use_safetensors': True})
    vectors = model.encode([input_text(e) for e in index['episodes']], batch_size=8,
                           show_progress_bar=False, normalize_embeddings=False)
    data = {'model': HF_MODEL, 'model_revision': HF_REVISION,
            'generated_at': datetime.now(timezone.utc).isoformat(),
            'source_sha256': index['_meta']['source_sha256'],
            'episodes': [{'id': e['id'], 'input_sha256': digest(input_text(e)), 'embedding': v.tolist()}
                         for e, v in zip(index['episodes'], vectors)]}
    validate_vectors(data, index, HF_MODEL, 768)
    temporary = HF_VECTORS.with_suffix('.json.tmp')
    temporary.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')) + '\n')
    temporary.replace(HF_VECTORS)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--embed', action='store_true', help='Rebuild vectors using the approved OpenAI model')
    parser.add_argument('--embed-huggingface', action='store_true', help='Rebuild with the cached approved HF model')
    parser.add_argument('--hf-cache', help='Local SentenceTransformer cache; no model download is performed')
    args = parser.parse_args()
    index = load_reviewed_index()
    if args.embed:
        embed(index)
    if args.embed_huggingface:
        embed_huggingface(index, args.hf_cache)
    validate_vectors(json.loads(VECTORS.read_text()), index)
    if HF_VECTORS.exists():
        validate_vectors(json.loads(HF_VECTORS.read_text()), index, HF_MODEL, 768)
    print(f"Validated six source sections and {len(index['episodes'])} reviewed episodes with matching embeddings")


if __name__ == '__main__':
    main()
