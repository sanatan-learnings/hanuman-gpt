// Opt-in public-fixture evaluation. Never reads visitor queries or runs chat generation.
import { readFile, open } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { createHash } from 'node:crypto';
import providers from '../_data/embedding-providers.json' with { type: 'json' };
import indexes from '../_data/embedding-indexes.json' with { type: 'json' };
import { resolveEmbeddingModel, normalizeEmbeddingResponse, validateEmbeddingMetadata,
    validateEmbeddingVector } from '../assets/js/embedding-protocol.mjs';
import { normalizeRetrievalConfig, rankSemanticVerses, rankKeywordVerses, selectPassages } from '../assets/js/guidance-retrieval.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const sha256 = value => createHash('sha256').update(value).digest('hex');
const identity = verse => `${verse.collection}/${verse.url.split(/[?#]/u)[0].split('/').filter(Boolean).at(-1)}`;

export function legacySelection(ranked, limit) {
    const buckets = new Map();
    for (const row of ranked) {
        if (!buckets.has(row.collection)) buckets.set(row.collection, []);
        buckets.get(row.collection).push(row);
    }
    const selected = [];
    while (selected.length < limit) {
        let added = false;
        for (const bucket of buckets.values()) {
            if (bucket.length && selected.length < limit) { selected.push(bucket.shift()); added = true; }
        }
        if (!added) break;
    }
    return selected;
}

export function legacyKeywordRanking(verses, query) {
    const lower = query.toLowerCase(), words = lower.split(/\s+/u).filter(word => word.length > 2);
    return verses.map(verse => {
        const meta = verse.metadata || {};
        const text = [verse.title, meta.transliteration, meta.literal_translation, meta.devanagari].join(' ').toLowerCase();
        return { ...verse, similarity: words.filter(word => text.includes(word)).length + (text.includes(lower) ? 5 : 0) };
    }).sort((a, b) => b.similarity - a.similarity);
}

export function compareSelection(scored, config, item, method = 'semantic', baseline = scored) {
    const { candidates, selected, scoreFloor } = selectPassages(scored, config, method);
    const summarize = rows => rows.map(row => ({ id: identity(row), url: row.url,
        score: Number(row.similarity.toFixed(6)), review_example: item.relevant_ids.includes(identity(row)) }));
    return {
        case: item.id, language: item.language, query: item.query, method,
        score_floor: Number(scoreFloor.toFixed(6)), review_examples: item.relevant_ids,
        expect_empty: item.expect_empty === true,
        legacy_three: summarize(legacySelection(baseline, 3)),
        legacy_six: summarize(legacySelection(baseline, config.context_verse_limit)),
        selected: summarize(selected),
        candidates: summarize(candidates).map(row => ({ ...row, selected: selected.some(v => identity(v) === row.id) }))
    };
}

async function main() {
    const { values } = parseArgs({ options: {
        site: { type: 'string', default: '_site' }, provider: { type: 'string', default: 'openai' },
        'query-vectors': { type: 'string' }, 'worker-url': { type: 'string' }, output: { type: 'string' }
    } });
    if (!values.output || (!!values['query-vectors'] === !!values['worker-url'])) {
        throw Error('Provide --output and exactly one of --query-vectors FILE or --worker-url URL; --site defaults to _site.');
    }
    if (!['openai', 'huggingface'].includes(values.provider)) throw Error('Use an enabled OpenAI or Hugging Face index.');
    const selection = resolveEmbeddingModel(providers, indexes, values.provider, providers[values.provider].default_model);
    const fixtureBytes = await readFile(path.join(ROOT, 'tests/fixtures/guidance-retrieval.json'));
    const fixture = JSON.parse(fixtureBytes);
    const html = await readFile(path.resolve(values.site, 'guidance/index.html'), 'utf8');
    const match = html.match(/window\.GUIDANCE_CONFIG\s*=\s*([^;]+);/u);
    if (!match) throw Error('Build the site with the current Guidance config first.');
    const config = normalizeRetrievalConfig(JSON.parse(match[1]));
    const manifestPath = path.join(ROOT, selection.indexPath.replace(/^\//u, ''));
    const manifestBytes = await readFile(manifestPath), manifest = JSON.parse(manifestBytes);
    validateEmbeddingMetadata(selection, manifest);
    const verses = { en: [], hi: [] }, payloads = [];
    for (const entry of manifest.files || manifest.collections) {
        const file = entry.path.startsWith('/') ? path.join(ROOT, entry.path.slice(1)) : path.join(path.dirname(manifestPath), entry.path);
        const bytes = await readFile(file), payload = JSON.parse(bytes);
        if (entry.checksum && sha256(bytes) !== entry.checksum) throw Error('Index checksum mismatch');
        validateEmbeddingMetadata(selection, payload, true);
        payloads.push({ collection: entry.collection, sha256: sha256(bytes) });
        for (const lang of ['en', 'hi']) {
            for (const verse of payload.verses[lang] || []) {
                validateEmbeddingVector(verse.embedding, selection.profile.dimensions);
                verses[lang].push({ ...verse, collection: verse.collection || entry.collection });
            }
        }
    }
    let cache;
    if (values['query-vectors']) {
        cache = JSON.parse(await readFile(values['query-vectors'], 'utf8'));
        if (cache.provider !== selection.provider || cache.model !== selection.model || cache.fixture_sha256 !== sha256(fixtureBytes)) {
            throw Error('Cached query vectors do not match the provider, model and public fixture.');
        }
        if (!Array.isArray(cache.queries) || cache.queries.length !== fixture.cases.length
            || new Set(cache.queries.map(item => item.id)).size !== fixture.cases.length) throw Error('Invalid query vector IDs');
        for (const item of fixture.cases) {
            validateEmbeddingVector(cache.queries.find(row => row.id === item.id)?.embedding, selection.profile.dimensions);
        }
    }
    let worker;
    if (values['worker-url']) {
        worker = new URL(values['worker-url']);
        if (!['http:', 'https:'].includes(worker.protocol) || worker.username || worker.password) throw Error('Invalid Worker URL');
    }
    // Reserve output before inference so an existing report never causes paid repeat calls.
    const output = await open(values.output, 'wx', 0o600);
    try {
        const results = [];
        for (const item of fixture.cases) {
            let embedding = cache?.queries.find(row => row.id === item.id).embedding;
            if (worker) {
                const response = await fetch(worker, { method: 'POST', headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ type: selection.providerConfig.worker_type, model: selection.model, input: item.query }),
                    signal: AbortSignal.timeout(45000) });
                if (!response.ok) throw Error(`Query embedding HTTP ${response.status}; raw body omitted.`);
                embedding = normalizeEmbeddingResponse(selection, await response.json());
            }
            results.push(compareSelection(rankSemanticVerses(verses[item.language], embedding), config, item));
            results.push(compareSelection(rankKeywordVerses(verses[item.language], item.query), config, item, 'keyword',
                legacyKeywordRanking(verses[item.language], item.query)));
        }
        await output.writeFile(JSON.stringify({
            scope: 'Retrieval-only comparison on public synthetic questions; review examples are non-exhaustive. Scores are not calibrated probabilities. Chat answer quality is not evaluated.',
            generated_at: new Date().toISOString(), provider: selection.provider, model: selection.model,
            fixture_sha256: sha256(fixtureBytes), config, manifest_sha256: sha256(manifestBytes), payloads,
            query_execution: cache?.metadata || { execution: 'Configured Worker embedding route; no chat calls' }, results
        }, null, 2) + '\n');
        console.log(`Recorded ${results.length} semantic/keyword comparisons for ${selection.provider}. Manual relevance review is required.`);
    } finally { await output.close(); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
    main().catch(error => { console.error(error.message); process.exitCode = 1; });
}
