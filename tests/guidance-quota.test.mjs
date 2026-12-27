import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../workers/cloudflare-worker.js';
import { GuidanceQuota, quotaKey, callQuota } from '../workers/guidance-quota.js';
import { quotaEnvironment, MemoryStorage } from './helpers/quota-worker.mjs';
import { GuidanceQuotaClient } from '../assets/js/guidance-quota.mjs';

const messages = [{ role: 'user', content: 'How can I find courage?' }];
let nextIp = 0;
function visitor(env = quotaEnvironment()) {
    const browserId = crypto.randomUUID(), ip = `quota-test-${++nextIp}`;
    return { env: { ...env, OPENAI_API_KEY: 'test-secret' }, browserId, ip,
        send(body, overrides = {}) {
            return worker.fetch(new Request('https://worker.example/', { method: 'POST',
                headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': ip,
                    'X-Guidance-Browser': browserId, ...overrides }, body: JSON.stringify(body) }), this.env);
        } };
}
const chat = () => ({ messages, questionId: crypto.randomUUID() });
const mockUpstream = t => t.mock.method(globalThis, 'fetch', async url => String(url).endsWith('/embeddings')
    ? Response.json({ data: [{ embedding: Array(1536).fill(0.1) }] })
    : Response.json({ choices: [{ message: { content: 'Courage through service.' }, finish_reason: 'stop' }] }));
const admin = (env, body, token = 'test-admin-secret') => worker.fetch(new Request('https://worker.example/quota/admin', {
    method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify(body)
}), env);
const supportId = async v => (await (await v.send({ type: 'guidance_quota' })).json()).supportId;

test('five questions include embedding + chat once each; sixth and replays never call upstream', async t => {
    const upstream = mockUpstream(t), v = visitor();
    for (let n = 1; n <= 5; n++) {
        const body = chat();
        const embedding = await v.send({ type: 'embeddings', input: 'courage', questionId: body.questionId });
        assert.equal(embedding.status, 200);
        const reply = await v.send(body);
        assert.equal(reply.status, 200);
        assert.equal(JSON.parse(reply.headers.get('X-Guidance-Quota')).used, n);
    }
    const rejected = await v.send(chat());
    assert.equal(rejected.status, 429);
    assert.equal((await rejected.json()).error.type, 'daily_quota_exceeded');
    assert.ok(Number(rejected.headers.get('Retry-After')) > 0);
    assert.match(rejected.headers.get('Access-Control-Expose-Headers'), /X-Guidance-Quota/);
    assert.equal(upstream.mock.callCount(), 10);
});

test('concurrent admissions and restarts cannot exceed five; replays are rejected durably', async () => {
    const storage = new MemoryStorage();
    const object = new GuidanceQuota({ storage });
    const ids = Array.from({ length: 20 }, () => crypto.randomUUID());
    const replies = await Promise.all(ids.map(questionId => callQuota(object, { action: 'consume', phase: 'chat', questionId })));
    assert.equal(replies.filter(reply => reply.status === 200).length, 5);
    assert.equal(replies.filter(reply => reply.status === 429).length, 15);
    const restarted = new GuidanceQuota({ storage });
    assert.equal((await callQuota(restarted, { action: 'consume', phase: 'chat', questionId: ids[0] })).status, 409);
    const status = await (await callQuota(restarted, { action: 'status' })).json();
    assert.equal(status.quota.used, 5);
});

test('browser and IP combinations are separate and browser-supplied exception flags have no effect', async t => {
    const upstream = mockUpstream(t), v = visitor();
    for (let n = 0; n < 5; n++) assert.equal((await v.send(chat())).status, 200);
    assert.equal((await v.send({ ...chat(), exempt: true, limit: null })).status, 429);
    assert.equal((await v.send(chat(), { 'X-Guidance-Browser': crypto.randomUUID() })).status, 200);
    assert.equal((await v.send(chat(), { 'CF-Connecting-IP': `different-${++nextIp}` })).status, 200);
    assert.equal(upstream.mock.callCount(), 7);
    const key = await supportId(v);
    assert.equal(key.length, 64);
    assert.notEqual(key, await quotaKey(v.browserId, v.ip, 'different-secret'));
});

test('invalid bodies, IDs, models, messages and inputs never consume quota or call providers', async t => {
    const upstream = mockUpstream(t), v = visitor();
    for (const body of [null, [], {}, { ...chat(), questionId: 'bad' }, { ...chat(), messages: [] },
        { ...chat(), model: 'arbitrary-expensive-model' }, { questionId: crypto.randomUUID(), type: 'embeddings', input: ' ' }]) {
        assert.equal((await v.send(body)).status, 400);
    }
    const status = await (await v.send({ type: 'guidance_quota' })).json();
    assert.equal(status.quota.used, 0);
    assert.equal(upstream.mock.callCount(), 0);
});

test('upstream failures count once; duplicate stages cannot repeat paid upstream requests', async t => {
    const upstream = t.mock.method(globalThis, 'fetch', async () => new Response('private failure', { status: 500 }));
    const v = visitor(), body = chat();
    assert.equal((await v.send(body)).status, 502);
    assert.equal((await v.send(body)).status, 409);
    assert.equal(upstream.mock.callCount(), 1);
    assert.equal((await (await v.send({ type: 'guidance_quota' })).json()).quota.used, 1);
});

test('missing quota bindings/secret fail closed, and admin requires authorization and valid scope', async t => {
    const upstream = mockUpstream(t), v = visitor();
    const key = await supportId(v);
    assert.equal((await admin(v.env, { action: 'set', key, limit: null, reason: 'Testing' }, 'wrong')).status, 401);
    for (const invalid of [{ limit: -1 }, { limit: 'unlimited' }, { expiresAt: 1 }, { key: v.ip }, { reason: '' }]) {
        assert.equal((await admin(v.env, { action: 'set', key, limit: 20, reason: 'Testing', ...invalid })).status, 400);
    }
    delete v.env.GUIDANCE_QUOTA;
    assert.equal((await v.send(chat())).status, 503);
    assert.equal(upstream.mock.callCount(), 0);
});

test('higher, unlimited, revoked and expiring exceptions retain daily usage and provide audit history', async t => {
    const v = visitor(), key = await supportId(v);
    const object = v.env.GUIDANCE_QUOTA.get(key);
    const consume = () => callQuota(object, { action: 'consume', phase: 'chat', questionId: crypto.randomUUID() });
    for (let n = 0; n < 5; n++) assert.equal((await consume()).status, 200);
    assert.equal((await consume()).status, 429);
    assert.equal((await admin(v.env, { action: 'set', key, limit: 20, reason: 'Approved testing' })).status, 200);
    for (let n = 5; n < 20; n++) assert.equal((await consume()).status, 200);
    assert.equal((await consume()).status, 429);
    await admin(v.env, { action: 'set', key, limit: null, reason: 'Maintainer' });
    assert.equal((await consume()).status, 200);
    await admin(v.env, { action: 'revoke', key, reason: 'Testing complete' });
    assert.equal((await consume()).status, 429);
    const expiresAt = Date.now() + 1000;
    await admin(v.env, { action: 'set', key, limit: null, reason: 'Temporary trial', expiresAt });
    assert.equal((await consume()).status, 200);
    t.mock.method(Date, 'now', () => expiresAt + 1);
    const status = await (await v.send({ type: 'guidance_quota' })).json();
    assert.equal(status.quota.used, 22);
    assert.equal(status.quota.limit, 5);
    assert.equal(status.quota.remaining, 0);
    const inspection = await (await admin(v.env, { action: 'inspect', key })).json();
    assert.deepEqual(inspection.audit.map(entry => entry.action), ['set', 'set', 'revoke', 'set', 'expire']);
    assert.ok(!JSON.stringify([...v.env.stores.get(key).data]).includes(v.ip));
    assert.ok(!JSON.stringify([...v.env.stores.get(key).data]).includes(v.browserId));
});

test('UTC reset and alarm cleanup remove old usage/IDs while retaining active exceptions', async t => {
    let now = Date.UTC(2026, 11, 27, 23, 59, 59);
    t.mock.method(Date, 'now', () => now);
    const storage = new MemoryStorage(), object = new GuidanceQuota({ storage });
    await callQuota(object, { action: 'set', limit: 20, reason: 'Trial' });
    const before = await (await callQuota(object, { action: 'consume', phase: 'chat', questionId: crypto.randomUUID() })).json();
    assert.equal(before.quota.resetAt, Date.UTC(2026, 11, 28));
    now += 2000;
    await object.alarm();
    const after = await (await callQuota(object, { action: 'status' })).json();
    assert.equal(after.quota.used, 0);
    assert.equal(after.quota.limit, 20);
    assert.ok(!storage.data.has('d:2026-12-27'));
    now += 86400000;
    await object.alarm();
    assert.ok(![...storage.data.keys()].some(key => key.includes('2026-12-27')));
});

function client(options = {}) {
    const data = new Map();
    return new GuidanceQuotaClient({ url: 'https://worker.example', crypto,
        storage: { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) },
        fetch: async () => { throw Error('Unavailable'); }, ...options });
}
test('browser identity survives client recreation, and server time controls countdown across clock skew/backgrounding', () => {
    let now = 1000;
    const c = client({ now: () => now });
    const id = c.headers()['X-Guidance-Browser'];
    const restored = client({ storage: c.storage });
    assert.equal(restored.headers()['X-Guidance-Browser'], id);
    c.accept({ limit: 5, used: 5, remaining: 0, serverNow: 100000, resetAt: 106000 });
    assert.equal(c.blocked, true);
    assert.match(c.message('en'), /00:00:06/);
    assert.match(c.message('hi'), /00:00:06/);
    now += 4000;
    assert.match(c.message('en'), /00:00:02/);
    now += 4000;
    assert.match(c.message('en'), /Checking the new daily allowance/);
    assert.equal(c.blocked, true); // Never unlock from the local timer alone.
});

test('status refresh unlocks grants, handles unlimited and revocation, and fails closed on outages', async () => {
    let quota = { limit: 5, remaining: 0, used: 5, serverNow: 1000, resetAt: 100000 };
    const c = client({ now: () => 1000, fetch: async () => Response.json({ quota, supportId: 'opaque' }) });
    await c.refresh();
    assert.equal(c.blocked, true);
    quota = { ...quota, limit: 20, remaining: 15 };
    await c.refresh();
    assert.equal(c.blocked, false);
    assert.match(c.message('en'), /15 of 20/);
    quota = { ...quota, limit: null, remaining: null };
    await c.refresh();
    assert.match(c.message('en'), /Unlimited/);
    assert.doesNotMatch(c.message('en'), /\d\d:\d\d/);
    quota = { ...quota, limit: 5, remaining: 0 };
    await c.refresh();
    assert.equal(c.blocked, true);
    c.fetch = async () => new Response(null, { status: 503 });
    await c.refresh();
    assert.equal(c.blocked, true);
    assert.match(c.message('en'), /unavailable/);
});

test('unlimited daily exceptions retain the short-term per-IP burst limit', async t => {
    const upstream = mockUpstream(t), v = visitor(), key = await supportId(v);
    await admin(v.env, { action: 'set', key, limit: null, reason: 'Burst limiter test' });
    for (let n = 0; n < 10; n++) assert.equal((await v.send(chat())).status, 200);
    const rejected = await v.send(chat());
    assert.equal(rejected.status, 429);
    assert.equal((await rejected.json()).error.type, 'burst_rate_limit_exceeded');
    assert.equal(upstream.mock.callCount(), 10);
    assert.equal((await (await v.send({ type: 'guidance_quota' })).json()).quota.used, 10);
});

test('slow model responses preserve clock calibration and stale responses cannot restore old quota state', () => {
    let now = 1000;
    const c = client({ now: () => now });
    c.accept({ limit: 5, used: 4, remaining: 1, serverNow: 100000, resetAt: 160000 });
    now += 45000;
    c.readResponse(new Response(null, { headers: { 'X-Guidance-Quota': JSON.stringify({
        limit: 5, used: 5, remaining: 0, serverNow: 100100, resetAt: 160000
    }) } }));
    assert.match(c.message('en'), /00:00:15/);
    c.accept({ limit: 5, used: 4, remaining: 1, serverNow: 100000, resetAt: 160000 });
    assert.equal(c.blocked, true);
});

test('a question spanning midnight completes once without consuming a second daily slot', async t => {
    let now = Date.UTC(2026, 11, 27, 23, 59, 59);
    t.mock.method(Date, 'now', () => now);
    const storage = new MemoryStorage(), object = new GuidanceQuota({ storage });
    const questionId = crypto.randomUUID(), questionDay = '2026-12-27';
    assert.equal((await callQuota(object, { action: 'consume', phase: 'embedding', questionId, questionDay })).status, 200);
    now += 2000;
    await object.alarm();
    assert.equal((await callQuota(object, { action: 'consume', phase: 'rerank', questionId, questionDay })).status, 200);
    const completion = await callQuota(object, { action: 'consume', phase: 'chat', questionId, questionDay });
    assert.equal(completion.status, 200);
    assert.equal((await completion.json()).quota.used, 0);
    assert.equal((await callQuota(object, { action: 'consume', phase: 'chat', questionId, questionDay })).status, 409);
    assert.equal((await callQuota(object, { action: 'consume', phase: 'chat', questionId: crypto.randomUUID(), questionDay })).status, 409);
});

test('quota polling/admin actions do not inflate inference telemetry; daily rejections remain safe Worker rate-limit events', async t => {
    const events = [];
    t.mock.method(console, 'log', event => events.push(event));
    mockUpstream(t);
    const v = visitor(), key = await supportId(v);
    await admin(v.env, { action: 'set', key, limit: 1, reason: 'Telemetry integration' });
    await v.send({ type: 'guidance_quota' });
    assert.equal(events.length, 0);
    assert.equal((await v.send(chat())).status, 200);
    assert.equal((await v.send(chat())).status, 429);
    assert.equal(events.length, 2);
    assert.equal(events[1].outcome, 'rate_limited');
    assert.equal(events[1].rate_limit_source, 'worker');
    assert.equal(events[1].operation, 'chat');
    assert.ok(!JSON.stringify(events).includes(key));
    assert.ok(!JSON.stringify(events).includes(v.browserId));
    assert.ok(!JSON.stringify(events).includes(v.ip));
});


test('embedding, ranking and answering share one slot, including the fifth question; stages cannot replay', async t => {
    const upstream = mockUpstream(t), v = visitor();
    let now = Date.now();
    t.mock.method(Date, 'now', () => now);
    for (let n = 1; n <= 5; n++) {
        const body = chat();
        assert.equal((await v.send({ type: 'embeddings', input: 'courage', questionId: body.questionId })).status, 200);
        assert.equal((await v.send({ ...body, chatStage: 'rerank' })).status, 200);
        const reply = await v.send({ ...body, chatStage: 'answer' });
        assert.equal(reply.status, 200);
        assert.equal(JSON.parse(reply.headers.get('X-Guidance-Quota')).used, n);
        assert.equal((await v.send({ ...body, chatStage: 'rerank' })).status, 409);
        assert.equal((await v.send({ ...body, chatStage: 'answer' })).status, 409);
        assert.equal((await v.send(body)).status, 409); // Legacy answer cannot bypass replay protection.
        now += 61000; // Keep the unchanged short-term limiter independent of the daily allowance.
    }
    assert.equal((await v.send({ ...chat(), chatStage: 'rerank' })).status, 429);
    assert.equal(upstream.mock.callCount(), 15);
});

test('unknown ranking stages consume nothing; completed answers prohibit late ranking', async t => {
    const upstream = mockUpstream(t), v = visitor(), body = chat();
    for (const chatStage of ['other', null, {}, 1]) {
        assert.equal((await v.send({ ...body, chatStage })).status, 400);
    }
    assert.equal((await (await v.send({ type: 'guidance_quota' })).json()).quota.used, 0);
    assert.equal(upstream.mock.callCount(), 0);
    assert.equal((await v.send(body)).status, 200);
    assert.equal((await v.send({ ...body, chatStage: 'rerank' })).status, 409);
    assert.equal(upstream.mock.callCount(), 1);
});
