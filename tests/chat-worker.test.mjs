import test from 'node:test';
import assert from 'node:assert/strict';
import { workerWithQuota as worker } from './helpers/quota-worker.mjs';

let ip = 0;
const request = body => new Request('https://worker.example', {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': `test-${++ip}` },
    body: JSON.stringify(body)
});
const messages = [
    { role: 'system', content: 'Answer using the supplied verses.' },
    { role: 'user', content: 'मुझे साहस कैसे मिले?' },
    { role: 'assistant', content: 'Hanumanji connects courage with service.' },
    { role: 'user', content: 'How can I apply that today?' }
];
const env = { OPENAI_API_KEY: 'openai-test-secret', NVIDIA_API_KEY: 'nvidia-test-secret' };
const answer = content => ({ choices: [{ message: { content }, finish_reason: 'stop' }] });

test('legacy OpenAI route preserves conversation, credentials and response shape', async t => {
    t.mock.method(globalThis, 'fetch', async (url, options) => {
        assert.equal(url, 'https://api.openai.com/v1/chat/completions');
        assert.equal(options.headers.Authorization, 'Bearer openai-test-secret');
        const body = JSON.parse(options.body);
        assert.deepEqual(body.messages, messages);
        assert.equal(body.model, 'gpt-5.4-mini');
        assert.equal(body.max_completion_tokens, 1024);
        assert.equal(body.reasoning_effort, 'none');
        assert.equal(body.max_tokens, undefined);
        assert.equal(body.temperature, undefined);
        return Response.json(answer('An answer with a verse reference.'));
    });
    const response = await worker.fetch(request({ messages }), env);
    assert.equal(response.status, 200);
    const result = await response.json();
    assert.equal(result.choices[0].message.content, 'An answer with a verse reference.');
    assert.equal(result.provider, 'openai');
    assert.equal(response.headers.get('Access-Control-Allow-Origin'), '*');
});

test('NVIDIA API defaults to Lightning with its own secret and server-owned model parameters', async t => {
    t.mock.method(globalThis, 'fetch', async (url, options) => {
        assert.equal(url, 'https://integrate.api.nvidia.com/v1/chat/completions');
        assert.equal(options.headers.Authorization, 'Bearer nvidia-test-secret');
        const body = JSON.parse(options.body);
        assert.deepEqual(body.messages, messages);
        assert.equal(body.model, 'nvidia/nemotron-3.5-lightning-30b-a3b');
        assert.equal(body.max_tokens, 2048);
        assert.equal(body.temperature, 1);
        assert.deepEqual(body.chat_template_kwargs, { enable_thinking: false });
        assert.equal(body.base_url, undefined);
        return Response.json(answer('साहस के साथ सेवा करें।'));
    });
    const response = await worker.fetch(request({ type: 'chat_nvidia-api', messages,
        max_tokens: 1000000, temperature: 42, base_url: 'https://attacker.example' }), env);
    assert.equal(response.status, 200);
    const result = await response.json();
    assert.equal(result.choices[0].message.content, 'साहस के साथ सेवा करें।');
    assert.equal(result.provider, 'nvidia-api');
    assert.ok(!JSON.stringify(result).includes('test-secret'));
});

test('Lightning uses its registered public endpoint and bounded non-streaming parameters', async t => {
    t.mock.method(globalThis, 'fetch', async (url, options) => {
        assert.equal(url, 'https://integrate.api.nvidia.com/v1/chat/completions');
        assert.equal(options.headers.Authorization, 'Bearer nvidia-test-secret');
        const body = JSON.parse(options.body);
        assert.equal(body.model, 'nvidia/nemotron-3.5-lightning-30b-a3b');
        assert.equal(body.max_tokens, 2048);
        assert.equal(body.stream, false);
        assert.deepEqual(body.chat_template_kwargs, { enable_thinking: false });
        assert.deepEqual(body.messages, messages);
        return Response.json(answer('श्रद्धा और सेवा के साथ आगे बढ़ें।'));
    });
    const response = await worker.fetch(request({ type: 'chat_nvidia-api',
        model: 'nvidia/nemotron-3.5-lightning-30b-a3b', stream: true, max_tokens: 999999, messages }), env);
    assert.equal(response.status, 200);
    const result = await response.json();
    assert.equal(result.model, 'nvidia/nemotron-3.5-lightning-30b-a3b');
    assert.match(result.choices[0].message.content, /श्रद्धा/);
});


test('unsupported models, providers and invalid messages never reach upstream', async t => {
    const fetch = t.mock.method(globalThis, 'fetch', () => { throw new Error('Must not call'); });
    for (const body of [
        { type: 'chat_nvidia-api', model: 'arbitrary-expensive-model', messages },
        { type: 'chat_openai', model: 'nvidia/nemotron-3-ultra-550b-a55b', messages },
        { type: 'chat_openai', model: 'gpt-4o', messages },
        { type: 'chat_unknown', messages },
        { type: 'chat_inference-hub', messages },
        { type: 'chat_openai', messages: [] },
        { type: 'chat_openai', messages: [{ role: 'user', content: { text: 'invalid' } }] },
        { type: 'chat_openai', messages: [{ role: 'tool', content: 'unsupported' }] },
        { type: 'chat_openai', messages: [{ role: 'user', content: 'x'.repeat(120001) }] }
    ]) assert.equal((await worker.fetch(request(body), env)).status, 400);
    assert.equal(fetch.mock.callCount(), 0);
});

test('missing NVIDIA API secret gives a configuration error without using the OpenAI key', async t => {
    const fetch = t.mock.method(globalThis, 'fetch', () => { throw new Error('Must not call'); });
    const response = await worker.fetch(request({ type: 'chat_nvidia-api', messages }),
        { OPENAI_API_KEY: env.OPENAI_API_KEY, INFERENCE_HUB_API_KEY: 'old-hub-key-must-not-be-used' });
    assert.equal(response.status, 503);
    assert.equal(fetch.mock.callCount(), 0);
});

test('upstream authentication, quota and service errors are safe and actionable', async t => {
    for (const [status, expected] of [[401, 502], [403, 502], [429, 429], [500, 502]]) {
        const fetch = t.mock.method(globalThis, 'fetch', async () =>
            new Response('sensitive provider response with secret', { status }));
        const response = await worker.fetch(request({ type: 'chat_nvidia-api', messages }), env);
        assert.equal(response.status, expected);
        assert.ok(!(await response.text()).includes('sensitive'));
        fetch.mock.restore();
    }
});

test('network failures and timeouts do not expose internal details', async t => {
    const fetch = t.mock.method(globalThis, 'fetch', async () => { throw new Error('Bearer secret at internal URL'); });
    let response = await worker.fetch(request({ type: 'chat_nvidia-api', messages }), env);
    assert.equal(response.status, 502);
    assert.ok(!(await response.text()).includes('Bearer'));
    fetch.mock.restore();
    t.mock.method(globalThis, 'fetch', async (_, { signal }) => new Promise((resolve, reject) => {
        signal.addEventListener('abort', () => reject(new Error('Aborted')), { once: true });
    }));
    response = await worker.fetch(request({ type: 'chat_nvidia-api', messages }), { ...env, CHAT_TIMEOUT_MS: '1' });
    assert.equal(response.status, 504);
});

test('empty, reasoning-only and truncated responses fail clearly', async t => {
    for (const data of [
        answer(''), answer('<think>hidden reasoning</think>'),
        { choices: [{ message: { reasoning_content: 'hidden' }, finish_reason: 'stop' }] },
        { choices: [{ message: { content: 'truncated' }, finish_reason: 'length' }] }
    ]) {
        const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json(data));
        assert.equal((await worker.fetch(request({ type: 'chat_nvidia-api', messages }), env)).status, 502);
        fetch.mock.restore();
    }
});


test('OpenAI embeddings retain their existing route, model and payload', async t => {
    t.mock.method(globalThis, 'fetch', async (url, options) => {
        assert.equal(url, 'https://api.openai.com/v1/embeddings');
        assert.deepEqual(JSON.parse(options.body), { model: 'text-embedding-3-small', input: 'courage' });
        return Response.json({ data: [{ embedding: Array(1536).fill(0.1) }] });
    });
    const response = await worker.fetch(request({ type: 'embeddings', input: 'courage' }), env);
    assert.equal(response.status, 200);
    assert.deepEqual((await response.json()).data[0].embedding, Array(1536).fill(0.1));
});
