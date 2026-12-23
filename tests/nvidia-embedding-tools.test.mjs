import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import providers from '../_data/embedding-providers.json' with { type: 'json' };
import { candidateSelection, requestVectors, scoreRanking, sourceCollections } from '../scripts/lib/embedding-tools.mjs';
import { buildEmbeddingRequest, validateEmbeddingMetadata } from '../assets/js/embedding-protocol.mjs';
import { generate } from '../scripts/generate-nvidia-embeddings.mjs';
import { evaluate } from '../scripts/evaluate-embedding-models.mjs';
import fixtures from './fixtures/embedding-evaluation.json' with { type: 'json' };

async function temporary(t) {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'hanuman-embedding-test-'));
    t.after(() => fs.rm(dir, { recursive: true, force: true }));
    return dir;
}
const vector = (dimensions, axis = 0) => Array.from({ length: dimensions }, (_, i) => i === axis ? 1 : 0);
async function sourceFixture(dir) {
    await fs.mkdir(path.join(dir, '_data'), { recursive: true });
    await fs.writeFile(path.join(dir, '_data/collections.yml'), 'first:\n  enabled: true\nsecond:\n  enabled: true\n');
    const base = path.join(dir, 'data/embeddings/providers/openai/collections');
    await fs.mkdir(base, { recursive: true });
    const entries = [];
    for (const [axis, collection] of ['first', 'second'].entries()) {
        const verse = { url: '/' + collection + '/verse/', title: axis ? 'Beta' : 'Alpha', metadata: { literal_translation: collection }, embedding: vector(1536, axis) };
        const data = { provider: 'openai', model: 'text-embedding-3-small', dimensions: 1536, verses: { en: [verse], hi: [verse] } };
        await fs.writeFile(path.join(base, collection + '.json'), JSON.stringify(data));
        entries.push({ collection, path: '/data/embeddings/providers/openai/collections/' + collection + '.json' });
    }
    await fs.writeFile(path.join(base, 'index.json'), JSON.stringify({ files: entries }));
}
function upstream(log = []) {
    return async (url, init) => {
        const body = JSON.parse(init.body); log.push({ url, body, authorization: init.headers.Authorization });
        const inputs = Array.isArray(body.input) ? body.input : [body.input];
        const dimensions = body.model.startsWith('nvidia/') ? 2048 : 1536;
        return Response.json({ data: inputs.map((input, index) => ({ index, embedding: vector(dimensions, input.includes('Beta') ? 1 : 0) })), usage: { total_tokens: 1 } });
    };
}

test('NVIDIA uses passage/query modes and native dimensions with a hidden candidate provider', async () => {
    assert.equal(providers['nvidia-api'].enabled, false);
    const selected = candidateSelection();
    for (const purpose of ['passage', 'query']) {
        const request = buildEmbeddingRequest(selected, purpose === 'passage' ? ['public text'] : 'question', purpose);
        assert.equal(request.url, 'https://integrate.api.nvidia.com/v1/embeddings');
        assert.equal(request.body.input_type, purpose);
        assert.equal(request.body.dimensions, 2048);
        assert.equal(request.body.truncate, 'NONE');
    }
    assert.throws(() => buildEmbeddingRequest(selected, ['question'], 'query'));
    assert.throws(() => validateEmbeddingMetadata(selected, { provider: selected.provider, model: selected.model, dimensions: 2048 }, true), /settings mismatch/);
    await assert.rejects(requestVectors(selected, ['text'], 'passage', 'key', async () => Response.json({ data: [{ index: 1, embedding: vector(2048) }] })), /batch index/);
});

test('generation matches coverage, resumes cached batches, and publishes no partial manifest', async t => {
    const dir = await temporary(t); await sourceFixture(dir);
    const outputDir = path.join(dir, 'candidate'), cacheDir = path.join(dir, 'cache');
    let calls = 0;
    await assert.rejects(generate({ sourceRoot: dir, outputDir, cacheDir, batchSize: 2, key: 'key', log() {}, fetcher: async (...args) => {
        if (++calls === 2) return new Response('', { status: 400 });
        return upstream()(...args);
    } }), /HTTP 400/);
    await assert.rejects(fs.access(path.join(outputDir, 'index.json')));
    const remaining = [];
    const manifest = await generate({ sourceRoot: dir, outputDir, cacheDir, batchSize: 2, key: 'key', log() {}, fetcher: upstream(remaining) });
    assert.equal(remaining.length, 1);
    assert.equal(manifest.files.length, 2);
    assert.deepEqual(manifest.files.map(e => e.counts), [{ en: 1, hi: 1 }, { en: 1, hi: 1 }]);
    const data = JSON.parse(await fs.readFile(path.join(outputDir, 'first.json')));
    assert.equal(data.query_options.input_type, 'query');
    assert.equal(data.passage_options.input_type, 'passage');
    assert.equal(data.verses.en[0].embedding.length, 2048);
    assert.match(data.verses.en[0].document_fingerprint, /^[a-f0-9]{64}$/);
    await assert.rejects(generate({ sourceRoot: dir, outputDir, cacheDir, key: 'key', log() {} }), /already exists/);
});

test('evaluation requires equal coverage and records ranked sources and metrics without changing chat', async t => {
    const dir = await temporary(t); await sourceFixture(dir);
    const outputDir = path.join(dir, 'candidate');
    await generate({ sourceRoot: dir, outputDir, cacheDir: path.join(dir, 'cache'), key: 'nvidia-key', fetcher: upstream(), log() {} });
    const calls = [], output = path.join(dir, 'results.jsonl');
    const summary = await evaluate({ sourceRoot: dir, nvidiaIndex: path.join(outputDir, 'index.json'), output,
        env: { NVIDIA_API_KEY: 'nvidia-key', OPENAI_API_KEY: 'openai-key' }, fetcher: upstream(calls),
        cases: [{ id: 'alpha-en', language: 'en', retrieval_language: 'en', query: 'Alpha', expected_urls: ['/first/verse/'] }] });
    assert.equal(calls.length, 2);
    assert.equal(calls[0].body.input_type, 'query');
    assert.equal(calls[0].authorization, 'Bearer nvidia-key');
    assert.equal(calls[1].authorization, 'Bearer openai-key');
    assert.equal(summary['nvidia-api'].hitAt3, 1);
    assert.equal(summary.openai.mrrAt10, 1);
    const report = await fs.readFile(output, 'utf8');
    assert.ok(!report.includes('nvidia-key') && !report.includes('openai-key'));
    assert.equal((await fs.stat(output)).mode & 0o777, 0o600);
    const file = path.join(outputDir, 'first.json'), data = JSON.parse(await fs.readFile(file));
    data.verses.en[0].title = 'Stale title';
    await fs.writeFile(file, JSON.stringify(data));
    await assert.rejects(evaluate({ sourceRoot: dir, nvidiaIndex: path.join(outputDir, 'index.json'), output: path.join(dir, 'stale.jsonl'), env: { NVIDIA_API_KEY: 'key', OPENAI_API_KEY: 'key' } }), /Stale NVIDIA passage/);
    data.verses.en[0].title = 'Alpha';
    data.verses.hi = [];
    await fs.writeFile(file, JSON.stringify(data));
    await assert.rejects(evaluate({ sourceRoot: dir, nvidiaIndex: path.join(outputDir, 'index.json'), output: path.join(dir, 'invalid.jsonl'), env: { NVIDIA_API_KEY: 'key', OPENAI_API_KEY: 'key' } }), /Unequal passage coverage/);
});

test('relevance fixtures resolve to real public passages in every retrieval language', async () => {
    const sources = await sourceCollections();
    assert.equal(fixtures.length, 21);
    for (const example of fixtures) {
        const urls = sources.flatMap(source => source.data.verses[example.retrieval_language].map(v => v.url));
        assert.ok(example.expected_urls.every(url => urls.includes(url)), example.id);
    }
    assert.deepEqual(scoreRanking([{ url: '/wrong/' }, { url: '/right/' }], ['/right/']), { hitAt3: 1, reciprocalRankAt10: 0.5, firstRelevantRank: 2 });
});
