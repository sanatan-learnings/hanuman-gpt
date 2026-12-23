import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import providers from '../_data/embedding-providers.json' with { type: 'json' };
import indexes from '../_data/embedding-indexes.json' with { type: 'json' };
import { resolveEmbeddingModel, buildEmbeddingRequest, normalizeEmbeddingResponse, validateEmbeddingMetadata, validateEmbeddingVector } from '../assets/js/embedding-protocol.mjs';

const selection = provider => resolveEmbeddingModel(providers, indexes, provider);

test('registered models resolve to their own index and reject unknown or incompatible selections', () => {
    for (const [provider, config] of Object.entries(providers)) {
        if (config.enabled === false) { assert.throws(() => selection(provider)); continue; }
        for (const model of Object.keys(config.models)) {
            const resolved = resolveEmbeddingModel(providers, indexes, provider, model);
            assert.equal(resolved.index.model, model);
            assert.equal(resolved.index.provider, provider);
            assert.equal(resolved.index.dimensions, resolved.profile.dimensions);
        }
    }
    for (const provider of ['missing', '__proto__']) assert.throws(() => selection(provider));
    assert.throws(() => resolveEmbeddingModel(providers, indexes, 'openai', providers.huggingface.default_model));
    for (const invalid of [['text-embedding-3-small'], {}, 1536, true]) {
        assert.throws(() => resolveEmbeddingModel(providers, indexes, 'openai', invalid), /must be a string/);
    }
    assert.throws(() => resolveEmbeddingModel(providers, { ...indexes, 'openai-small': { ...indexes['openai-small'], dimensions: 768 } }, 'openai'));
    assert.throws(() => resolveEmbeddingModel(providers, {}, 'openai'));
});

test('query adapters preserve provider-specific formats and normalize flat or pooled responses', () => {
    const openai = selection('openai'), hf = selection('huggingface'), cohere = selection('bedrock-cohere');
    assert.deepEqual(buildEmbeddingRequest(openai, 'courage').body, { model: openai.model, input: 'courage' });
    assert.deepEqual(buildEmbeddingRequest(cohere, 'courage').body, { texts: ['courage'], input_type: 'search_query', truncate: 'END' });
    assert.deepEqual(buildEmbeddingRequest(hf, 'courage').body, { inputs: 'courage', options: { wait_for_model: true } });
    assert.match(buildEmbeddingRequest(hf, 'x').url, /sentence-transformers%2F/);
    assert.throws(() => buildEmbeddingRequest(openai, '   '));
    const vector = Array(768).fill(2);
    assert.deepEqual(normalizeEmbeddingResponse(hf, vector), vector);
    assert.deepEqual(normalizeEmbeddingResponse(hf, [Array(768).fill(1), Array(768).fill(3)]), vector);
    assert.throws(() => normalizeEmbeddingResponse(hf, [vector, [1]]));
    assert.throws(() => normalizeEmbeddingResponse(openai, { data: [{ embedding: vector }] }));
    assert.throws(() => validateEmbeddingVector([NaN, 1], 2));
    assert.throws(() => validateEmbeddingVector(['1', 2], 2));
    assert.throws(() => validateEmbeddingMetadata(openai, { model: hf.model }));
});

test('all checked-in collection vectors match their registered model and dimensions', () => {
    const root = new URL('../', import.meta.url).pathname;
    for (const provider of Object.keys(providers)) {
        if (providers[provider].enabled === false) continue;
        const selected = selection(provider);
        const file = path.join(root, selected.indexPath);
        const manifest = JSON.parse(fs.readFileSync(file));
        validateEmbeddingMetadata(selected, manifest);
        for (const entry of manifest.files || manifest.collections) {
            validateEmbeddingMetadata(selected, entry);
            const payloadPath = entry.path.startsWith('/') ? path.join(root, entry.path) : path.join(path.dirname(file), entry.path);
            const payload = JSON.parse(fs.readFileSync(payloadPath));
            validateEmbeddingMetadata(selected, payload, true);
            for (const verses of Object.values(payload.verses)) {
                for (const verse of verses) validateEmbeddingVector(verse.embedding, selected.profile.dimensions);
            }
        }
    }
});
