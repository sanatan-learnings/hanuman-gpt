import test from 'node:test';
import assert from 'node:assert/strict';
import { workerWithQuota as worker } from './helpers/quota-worker.mjs';
let count = 0;
const request = body => new Request('https://worker.example', { method: 'POST', headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': 'emb-test-' + ++count }, body: JSON.stringify(body) });
const env = { OPENAI_API_KEY: 'openai-test', HF_TOKEN: 'hf-test', AWS_ACCESS_KEY_ID: 'aws-test', AWS_SECRET_ACCESS_KEY: 'aws-secret' };

test('Hugging Face uses its credential, registered model and options, preserving response shape', async t => {
    const vector = Array(768).fill(0.1);
    t.mock.method(globalThis, 'fetch', async (url, init) => {
        assert.match(url, /^https:\/\/router.huggingface.co\/pipeline\/feature-extraction\//);
        assert.equal(init.headers.Authorization, 'Bearer hf-test');
        assert.deepEqual(JSON.parse(init.body), { inputs: 'साहस', options: { wait_for_model: true } });
        return Response.json(vector);
    });
    const response = await worker.fetch(request({ type: 'hf_embeddings', input: 'साहस', base_url: 'https://untrusted.example', options: { wait_for_model: false } }), env);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), vector);
});

test('Bedrock uses its signed adapter and search_query settings with legacy response shape', async t => {
    t.mock.method(globalThis, 'fetch', async (url, init) => {
        assert.match(url, /^https:\/\/bedrock-runtime.us-east-1.amazonaws.com\/model\/cohere.embed-multilingual-v3\/invoke$/);
        assert.deepEqual(JSON.parse(init.body), { texts: ['courage'], input_type: 'search_query', truncate: 'END' });
        assert.ok(init.headers.Authorization || init.headers.authorization);
        return Response.json({ embeddings: [Array(1024).fill(0.2)] });
    });
    const response = await worker.fetch(request({ type: 'bedrock_embeddings', input: 'courage', input_type: 'search_document' }), env);
    assert.equal(response.status, 200);
    const data = await response.json();
    assert.equal(data.provider, 'bedrock-cohere');
    assert.equal(data.model, 'cohere.embed-multilingual-v3');
    assert.equal(data.embedding.length, 1024);
});

test('invalid model/input and missing credentials never make an upstream call', async t => {
    t.mock.method(globalThis, 'fetch', () => { throw Error('Unexpected upstream call'); });
    for (const body of [
        { type: 'embeddings', model: 'unregistered', input: 'x' },
        { type: 'hf_embeddings', model: 'text-embedding-3-small', input: 'x' },
        { type: 'bedrock_embeddings', input: ' ' }
    ]) assert.equal((await worker.fetch(request(body), env)).status, 400);
    assert.equal((await worker.fetch(request({ type: 'hf_embeddings', input: 'x' }), { OPENAI_API_KEY: 'other' })).status, 500);
});

test('malformed dimensions and provider errors fail safely without exposing raw upstream bodies', async t => {
    for (const reply of [Response.json({ data: [{ embedding: [1] }] }), new Response('private-upstream-detail', { status: 429 })]) {
        t.mock.method(globalThis, 'fetch', async () => reply);
        const response = await worker.fetch(request({ type: 'embeddings', input: 'x' }), env);
        assert.ok([502, 429].includes(response.status));
        assert.ok(!(await response.text()).includes('private-upstream-detail'));
        t.mock.restoreAll();
    }
});
