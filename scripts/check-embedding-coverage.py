#!/usr/bin/env python3
"""Check registered embedding indexes against published pages without API calls."""
import argparse
import hashlib
import json
from pathlib import Path
import sys

import yaml


def published_urls(root):
    collections = yaml.safe_load((root / '_data/collections.yml').read_text())
    expected = {}
    for key, config in collections.items():
        if not config.get('enabled'):
            continue
        urls = []
        directory = root / '_verses' / config.get('subdirectory', key)
        for page in directory.glob('*.md'):
            text = page.read_text(encoding='utf-8')
            if not text.startswith('---\n'):
                continue  # Collection README files are not published verse pages.
            frontmatter = yaml.safe_load(text[4:].split('\n---', 1)[0])
            if not frontmatter or frontmatter.get('layout') != 'verse':
                continue
            url = frontmatter.get('permalink')
            if not isinstance(url, str) or not url.startswith('/'):
                raise ValueError(f'Missing permalink: {page.relative_to(root)}')
            if url in urls:
                raise ValueError(f'Duplicate published permalink: {url}')
            urls.append(url)
        if urls:
            expected[key] = set(urls)
    return expected


def audit_provider(root, provider):
    indexes = json.loads((root / '_data/embedding-indexes.json').read_text())
    profiles = [x for x in indexes.values() if x['provider'] == provider]
    if not profiles:
        raise ValueError(f'No registered index for {provider}')
    expected = published_urls(root)
    reports = []
    for profile in profiles:
        errors = []
        manifest_path = root / profile['index_path'].lstrip('/')
        manifest = json.loads(manifest_path.read_text())
        entries = manifest.get('files', manifest.get('collections', []))
        keys = [x['collection'] for x in entries]
        if len(keys) != len(set(keys)):
            errors.append('Duplicate manifest collections')
        for key in sorted(set(expected) - set(keys)):
            errors.append(f'{key}: missing collection')
        for key in sorted(set(keys) - set(expected)):
            errors.append(f'{key}: index has no enabled published collection')
        counts = {}
        for entry in entries:
            key = entry['collection']
            if key not in expected:
                continue
            payload_path = (root / entry['path'].lstrip('/') if entry['path'].startswith('/')
                            else manifest_path.parent / entry['path'])
            raw = payload_path.read_bytes()
            payload = json.loads(raw)
            for field in ('provider', 'model', 'dimensions'):
                if payload.get(field) != profile[field]:
                    errors.append(f'{key}: {field} does not match the registered index')
            if entry.get('checksum') and hashlib.sha256(raw).hexdigest() != entry['checksum']:
                errors.append(f'{key}: manifest checksum mismatch')
            counts[key] = {}
            for lang in ('en', 'hi'):
                verses = payload.get('verses', {}).get(lang, [])
                urls = [x.get('url') for x in verses]
                counts[key][lang] = len(urls)
                if len(urls) != len(set(urls)):
                    errors.append(f'{key}/{lang}: duplicate indexed URLs')
                missing = expected[key] - set(urls)
                stale = set(urls) - expected[key]
                if missing:
                    errors.append(f'{key}/{lang}: {len(missing)} missing published URL(s)')
                if stale:
                    errors.append(f'{key}/{lang}: {len(stale)} indexed URL(s) have no published page')
                if entry.get('counts', {}).get(lang) != len(urls):
                    errors.append(f'{key}/{lang}: manifest count mismatch')
        reports.append({'provider': provider, 'model': profile['model'], 'collections': counts,
                        'complete': not errors, 'errors': errors})
    return reports


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--root', type=Path, default=Path(__file__).resolve().parents[1])
    parser.add_argument('--provider', action='append', help='Repeat to check multiple providers')
    args = parser.parse_args()
    reports = [r for provider in (args.provider or ['openai', 'huggingface'])
               for r in audit_provider(args.root, provider)]
    print(json.dumps(reports, ensure_ascii=False, indent=2))
    return int(any(not r['complete'] for r in reports))


if __name__ == '__main__':
    sys.exit(main())
