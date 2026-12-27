import test from 'node:test';
import assert from 'node:assert/strict';
import { workerWithQuota as worker } from './helpers/quota-worker.mjs';

let sequence = 0;
const env = { OPENAI_API_KEY: 'secret-key-sentinel', NVIDIA_API_KEY: 'secret-key-sentinel', HF_TOKEN: 'secret-key-sentinel' };
const messages = [{ role: 'user', content: 'private-question-sentinel' }];
const chat = { type: 'chat_openai', messages };
const embedding = { type: 'embeddings', input: 'private-question-sentinel' };
const answer = { choices: [{ message: { content: 'private-answer-sentinel' }, finish_reason: 'stop' }] };
const request = (body, { path = '/', ip = 'ops-' + ++sequence, origin, method = 'POST', raw } = {}) => new Request('https://worker.example' + path, {
    method, headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': ip, ...(origin ? { Origin: origin } : {}) },
    ...(method === 'POST' ? { body: raw ?? JSON.stringify(body) } : {})
});
function capture(t) {
    const events = [];
    t.mock.method(console, 'log', event => events.push(event));
    return events;
}
const browserEvent = { event: 'retrieval', provider: 'openai', model: 'text-embedding-3-small', duration_ms: 35,
    outcome: 'success', method: 'keyword', reason: 'query_embedding_failed', mode: 'worker' };
const report = (body = browserEvent, options = {}) => request(body, { path: '/telemetry', origin: 'https://hanumanji.ai', ...options });

function checkSafe(event) {
    assert.equal(event.schema_version, 1);
    assert.ok(Number.isInteger(event.duration_ms));
    assert.ok(event.duration_ms >= 0);
    assert.doesNotMatch(JSON.stringify(event), /private-|secret-key|Bearer|worker\.example/);
}

test('chat and embedding outcomes emit exactly one bounded server event, never content', async t => {
    const events = capture(t);
    for (const body of [chat, embedding, { type: 'hf_embeddings', input: 'private-question-sentinel' }]) {
        const success = body === chat ? answer : body === embedding ? { data: [{ embedding: Array(1536).fill(0.1) }] } : Array(768).fill(0.1);
        for (const [status, outcome, result] of [[200, 'success', success], [429, 'rate_limited', {}], [401, 'provider_error', {}], [503, 'provider_error', {}], [200, 'provider_error', {}]]) {
            const upstream = t.mock.method(globalThis, 'fetch', async () => Response.json(result, { status }));
            const before = events.length;
            const response = await worker.fetch(request(body), env);
            assert.equal(events.length, before + 1);
            const event = events.at(-1);
            assert.equal(event.source, 'worker');
            assert.equal(event.event, 'api_request');
            assert.equal(event.operation, body === chat ? 'chat' : 'query_embedding');
            assert.equal(event.provider, body.type === 'hf_embeddings' ? 'huggingface' : 'openai');
            assert.equal(event.outcome, outcome);
            assert.equal(event.http_status, response.status);
            assert.equal(event.rate_limit_source, status === 429 ? 'provider' : 'none');
            checkSafe(event);
            upstream.mock.restore();
        }
    }
});

test('network failures, timeouts, invalid input and configuration errors have distinct safe outcomes', async t => {
    const events = capture(t);
    for (const body of [chat, embedding]) {
        const upstream = t.mock.method(globalThis, 'fetch', async () => { throw Error('Bearer secret-key-sentinel private-question-sentinel'); });
        assert.equal((await worker.fetch(request(body), env)).status, 502);
        assert.equal(events.at(-1).outcome, 'provider_error');
        checkSafe(events.at(-1));
        upstream.mock.restore();
        t.mock.method(globalThis, 'fetch', (_, { signal }) => new Promise((resolve, reject) => {
            signal.addEventListener('abort', () => reject(Error('private-upstream-error')), { once: true });
        }));
        assert.equal((await worker.fetch(request(body), { ...env, CHAT_TIMEOUT_MS: '1', EMBEDDING_TIMEOUT_MS: '1' })).status, 504);
        assert.equal(events.at(-1).outcome, 'timeout');
        checkSafe(events.at(-1));
        t.mock.restoreAll();
        // Reinstall capture after restoring upstream mocks.
        t.mock.method(console, 'log', event => events.push(event));
        await worker.fetch(request(body), {});
        assert.equal(events.at(-1).outcome, 'configuration_error');
        checkSafe(events.at(-1));
    }
    const upstream = t.mock.method(globalThis, 'fetch', () => { throw Error('No upstream expected'); });
    for (const req of [request({ ...chat, model: 'private-model-sentinel' }), request({ messages: [] }), request({ type: 'embeddings', input: '   ' }), request(null), request({}, { raw: '{broken-json' })]) {
        assert.equal((await worker.fetch(req, env)).status, 400);
        assert.equal(events.at(-1).outcome, 'invalid_request');
        assert.equal(events.at(-1).model, 'unknown');
        checkSafe(events.at(-1));
    }
    assert.equal(upstream.mock.callCount(), 0);
});

test('browser reports are validated, bounded and labelled independently from server API outcomes', async t => {
    const events = capture(t);
    const upstream = t.mock.method(globalThis, 'fetch', () => { throw Error('No upstream expected'); });
    const response = await worker.fetch(report(), env);
    assert.equal(response.status, 204);
    assert.equal(response.headers.get('Access-Control-Allow-Origin'), 'https://hanumanji.ai');
    assert.equal(events.length, 1);
    assert.equal(events[0].source, 'browser');
    assert.equal(events[0].method, 'keyword');
    checkSafe(events[0]);
    for (const bad of [
        { ...browserEvent, question: 'private-question-sentinel' },
        { ...browserEvent, source: 'worker' },
        { ...browserEvent, event: 'api_request' },
        { ...browserEvent, provider: ['openai'] },
        { ...browserEvent, model: 'unregistered' },
        { ...browserEvent, duration_ms: 300001 },
        { ...browserEvent, duration_ms: -1 },
        { ...browserEvent, duration_ms: 1.5 },
        { ...browserEvent, method: 'semantic' },
        { ...browserEvent, outcome: 'failure' }
    ]) assert.equal((await worker.fetch(report(bad), env)).status, 400);
    assert.equal((await worker.fetch(report({}, { raw: '{broken' }), env)).status, 400);
    assert.equal((await worker.fetch(report({}, { raw: 'x'.repeat(2049) }), env)).status, 400);
    assert.equal(events.length, 1);
    assert.equal(upstream.mock.callCount(), 0);
});

test('telemetry CORS, size checks and preflight do not add operational events', async t => {
    const events = capture(t);
    for (const origin of ['https://untrusted.example', 'null', 'https://hanumanji.ai.attacker.example', 'http://localhost:4000']) {
        assert.equal((await worker.fetch(report(browserEvent, { origin }), env)).status, 403);
    }
    const capability = await worker.fetch(report(undefined, { method: 'GET' }), env);
    assert.deepEqual(await capability.json(), { operational_telemetry: 1 });
    const preflight = await worker.fetch(report(undefined, { method: 'OPTIONS' }), env);
    assert.equal(preflight.status, 204);
    assert.equal(preflight.headers.get('Access-Control-Allow-Origin'), 'https://hanumanji.ai');
    const streamed = new Request('https://worker.example/telemetry', {
        method: 'POST', duplex: 'half', headers: { Origin: 'https://hanumanji.ai', 'Content-Type': 'application/json' },
        body: new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode('x'.repeat(2049))); c.close(); } })
    });
    assert.equal((await worker.fetch(streamed, env)).status, 400);
    assert.equal(events.length, 0);
    await worker.fetch(request(undefined, { method: 'OPTIONS' }), env);
    assert.equal(events.length, 0);
});

test('browser reports cannot exhaust inference quota and inference limits are identified separately', async t => {
    const events = capture(t);
    const ip = 'separate-' + ++sequence;
    for (let i = 0; i < 60; i++) assert.equal((await worker.fetch(report(browserEvent, { ip }), env)).status, 204);
    assert.equal((await worker.fetch(report(browserEvent, { ip }), env)).status, 429);
    t.mock.method(globalThis, 'fetch', async () => Response.json(answer));
    for (let i = 0; i < 10; i++) assert.equal((await worker.fetch(request(chat, { ip }), env)).status, 200);
    assert.equal((await worker.fetch(request(chat, { ip }), env)).status, 429);
    assert.equal(events.at(-1).rate_limit_source, 'worker');
    assert.equal(events.at(-1).outcome, 'rate_limited');
    assert.equal(events.at(-1).provider, 'unknown');
    const anotherIp = 'api-first-' + ++sequence;
    for (let i = 0; i < 11; i++) await worker.fetch(request(chat, { ip: anotherIp }), env);
    assert.equal((await worker.fetch(report(browserEvent, { ip: anotherIp }), env)).status, 204);
});

test('a logging failure does not change a successful inference response', async t => {
    t.mock.method(console, 'log', () => { throw Error('Log sink failed'); });
    t.mock.method(globalThis, 'fetch', async () => Response.json(answer));
    assert.equal((await worker.fetch(request(chat), env)).status, 200);
    assert.equal((await worker.fetch(report(), env)).status, 204);
});

test('Bedrock embedding timeouts use the same bounded outcome without changing its signed request shape', async t => {
    const events = capture(t);
    t.mock.method(globalThis, 'fetch', (_, { signal, body, headers }) => {
        assert.deepEqual(JSON.parse(body), { texts: ['private-question-sentinel'], input_type: 'search_query', truncate: 'END' });
        assert.ok(headers.Authorization);
        return new Promise((resolve, reject) => {
            if (signal.aborted) return reject(Error('Aborted'));
            signal.addEventListener('abort', () => reject(Error('Aborted')), { once: true });
        });
    });
    const response = await worker.fetch(request({ type: 'bedrock_embeddings', input: 'private-question-sentinel' }), {
        AWS_ACCESS_KEY_ID: 'test-access-key', AWS_SECRET_ACCESS_KEY: 'test-secret', EMBEDDING_TIMEOUT_MS: '10'
    });
    assert.equal(response.status, 504);
    assert.equal(events.length, 1);
    assert.equal(events[0].provider, 'bedrock-cohere');
    assert.equal(events[0].outcome, 'timeout');
    checkSafe(events[0]);
});
