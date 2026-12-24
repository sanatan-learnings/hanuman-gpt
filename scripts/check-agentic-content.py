#!/usr/bin/env python3
"""Validate built content contracts, source parity, citations and bounded retrieval."""
import argparse
import hashlib
import json
import re
import xml.etree.ElementTree as ET
from datetime import UTC, date, datetime
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit

import jsonschema
import yaml


class Page(HTMLParser):
    def __init__(self, text):
        super().__init__()
        self.ids = []
        self.alternates = []
        self.feed(text)

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if attrs.get('id'):
            self.ids.append(attrs['id'])
        if tag == 'link' and attrs.get('rel') == 'alternate':
            self.alternates.append(attrs.get('href'))


def frontmatter(path):
    parts = path.read_text().split('---', 2)
    return yaml.safe_load(parts[1]) if len(parts) == 3 else {}


def check(root, destination):
    root, destination = Path(root).resolve(), Path(destination).resolve()
    catalog = json.loads((destination / 'content/v1/index.json').read_text())
    base = urlsplit(catalog['site_url'])
    prefix = base.path.rstrip('/')

    def local(url):
        parsed = urlsplit(url)
        assert parsed.netloc == base.netloc, f'Unexpected host: {url}'
        path = unquote(parsed.path)
        assert path == prefix or path.startswith(prefix + '/'), f'Unexpected baseurl: {url}'
        path = path[len(prefix):].lstrip('/')
        target = (destination / path).resolve()
        assert target.is_relative_to(destination), f'Unsafe path: {url}'
        if parsed.path.endswith('/'):
            target /= 'index.html'
        assert target.is_file(), f'Missing target: {url}'
        return target

    def validate(record, kind):
        schema = json.loads((destination / f'content/v1/{kind}.schema.json').read_text())
        jsonschema.Draft202012Validator.check_schema(schema)
        jsonschema.Draft202012Validator(schema, format_checker=jsonschema.FormatChecker()).validate(record)

    validate(catalog, 'catalog')
    registry = yaml.safe_load((root / '_data/collections.yml').read_text())
    expected = {}
    for key, config in registry.items():
        if not config.get('enabled'):
            continue
        for path in (root / '_verses' / config.get('subdirectory', key)).glob('**/*.md'):
            data = frontmatter(path)
            published_date = data.get('date')
            if isinstance(published_date, str):
                published_date = datetime.fromisoformat(published_date)
            if isinstance(published_date, date) and not isinstance(published_date, datetime):
                published_date = datetime.combine(published_date, datetime.min.time())
            if published_date is not None and published_date.replace(tzinfo=published_date.tzinfo or UTC) > datetime.now(UTC):
                continue
            if data.get('layout') == 'verse' and data.get('published') is not False and not data.get('draft'):
                expected[f'{key}/{path.stem}'] = data
    seen = set()
    records = []
    inventories = {}
    canonical_urls = set()
    for collection in catalog['collections']:
        inventory = json.loads(local(collection['inventory_url']).read_text())
        validate(inventory, 'collection')
        inventories[inventory['id']] = inventory
        assert collection['published_entries'] == len(inventory['entries'])
        assert len({entry['id'] for entry in inventory['entries']}) == len(inventory['entries'])
        config = registry[inventory['id']]
        canonical_file = next((root / 'data/verses' / (inventory['id'] + ext)
                               for ext in ('.yml', '.yaml') if (root / 'data/verses' / (inventory['id'] + ext)).is_file()), None)
        sequence = yaml.safe_load(canonical_file.read_text()).get('_meta', {}).get('sequence', []) if canonical_file else []
        assert inventory['canonical_entries'] == (len(sequence) if sequence else None)
        assert [item['id'].split('/')[-1] for item in inventory['canonical_inventory']] == sequence
        canon = inventory['canonical_inventory']
        assert len({entry['id'] for entry in canon}) == len(canon)
        if inventory['canonical_entries'] is not None:
            assert inventory['canonical_entries'] == len(canon)
            for entry in canon:
                assert entry['published'] == (entry['id'] in {x['id'] for x in inventory['entries']})
                assert bool(entry['canonical_url']) == entry['published']
        for entry in inventory['entries']:
            assert entry['id'] in expected, f'Unexpected exported verse: {entry["id"]}'
            seen.add(entry['id'])
            for lang, links in entry['languages'].items():
                record = json.loads(local(links['json']).read_text())
                assert record['id'] == entry['id'] and record['language'] == lang
                source = expected[entry['id']]
                assert record['source']['text'] == source['devanagari']
                assert record['transliteration']['text'] == source.get('transliteration')
                for field in ('literal_translation', 'interpretive_meaning', 'story'):
                    raw = source.get(field)
                    value = raw.get(lang) if isinstance(raw, dict) else (raw if lang == 'en' else None)
                    if isinstance(value, str) and not value.strip():
                        value = None
                    assert record['content'][field] == value, (entry['id'], lang, field)
                if lang == 'hi':
                    assert record['content']['pronunciation_notes'] is None
                for source_word, exported_word in zip(source.get('word_meanings', []), record['content']['word_meanings'] or []):
                    assert source_word['word'] == exported_word['word']
                    assert source_word.get('roman') == exported_word.get('roman')
                    meaning = source_word.get('meaning')
                    if isinstance(meaning, dict):
                        assert exported_word['meaning'] == (meaning.get(lang) or None)
                for media in record['media'].values():
                    if media:
                        assert local(media).stat().st_size > 0
                records.append(record)
    assert seen == set(expected), f'Missing published verse exports: {set(expected) - seen}'
    guide = json.loads((root / '_data/chalisa-learning.json').read_text())
    published = [c for c in guide['chapters'] if c['status'] == 'published']
    assert catalog['decoded']['published_chapters'] == len(published)
    assert len(catalog['decoded']['entries']) == len(published)
    for entry in catalog['decoded']['entries']:
        assert set(entry['languages']) == {'en'}
        record = json.loads(local(entry['languages']['en']['json']).read_text())
        raw_chapter = (root / record['provenance']['file']).read_text().split('---', 2)[2]
        assert record['content']['markdown'] == re.sub(r'<!-- Generated from.*?-->\s*', '', raw_chapter, count=1, flags=re.DOTALL).lstrip('\n')
        chapter_info = next(c for c in published if 'decoded/' + c['slug'] == record['id'])
        assert record['learning_question'] == chapter_info['question']
        assert record['provenance']['source_revision'] == guide['revision']
        assert record['provenance']['content_license'] == guide['license']
        assert record['provenance']['attribution'] == guide['credit']
        for related in record['related_verses']:
            local(related)
        records.append(record)
    for planned in catalog['decoded']['planned_chapters']:
        assert not (destination / 'content/v1/en' / (planned['id'] + '.json')).exists()
    pairs = set()
    for record in records:
        validate(record, 'entry')
        pair = record['id'], record['language']
        assert pair not in pairs
        pairs.add(pair)
        origin = root / record['provenance']['file']
        assert hashlib.sha256(origin.read_bytes()).hexdigest() == record['provenance']['content_sha256']
        page = Page(local(record['canonical_url']).read_text())
        assert record['exports']['json'] in page.alternates
        assert record['exports']['markdown'] in page.alternates
        canonical_urls.add(record['canonical_url'])
        assert len(page.ids) == len(set(page.ids)), f'Duplicate anchors: {record["id"]}'
        for section in record['sections'].values():
            assert unquote(urlsplit(section).fragment) in Page(local(section).read_text()).ids, section
        for link in record['navigation'].values():
            if link:
                local(link)
        markdown = local(record['exports']['markdown']).read_text()
        assert markdown.startswith('# '), f'Export was rendered to HTML: {record["id"]}'
        assert record['canonical_url'] in markdown
    sitemap = ET.fromstring((destination / 'sitemap.xml').read_text())
    locations = {loc.text for loc in sitemap.findall('.//{*}loc')}
    assert canonical_urls <= locations
    for location in locations:
        local(location)
    assert (destination / 'llms.txt').read_text().startswith('# Hanumanji.ai')
    assert 'GPTBot' not in (destination / 'robots.txt').read_text(), 'Unexpected training policy change'
    assert (destination / '_headers').is_file()
    assert (destination / 'content/404.html').is_file(), 'Missing content-specific 404; hosting may serve the homepage with HTTP 200'
    result = {'verses': len(seen), 'language_records': len(records), 'decoded_chapters': len(published),
              'collections': len(inventories),
              'largest_entry_bytes': max(local(r['exports']['json']).stat().st_size for r in records),
              'catalog_bytes': (destination / 'content/v1/index.json').stat().st_size}
    print(json.dumps(result, indent=2))
    return result


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--root', default=str(Path(__file__).resolve().parents[1]))
    parser.add_argument('--site', default='_site')
    args = parser.parse_args()
    check(args.root, args.site)
