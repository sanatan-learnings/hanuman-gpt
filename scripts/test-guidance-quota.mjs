#!/usr/bin/env node
// Optional real-runtime check. Model calls are mocked; no provider secrets are used.
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const require = createRequire(import.meta.url);
const runtime = require(process.env.GUIDANCE_TEST_MINIFLARE || 'miniflare');
const bundle = path.resolve(process.argv[2] || '/tmp/hanuman-quota-build/entry.js');
const directory = await mkdtemp(path.join(tmpdir(), 'hanuman-quota-test-'));
const adminScript = fileURLToPath(new URL('./guidance-quota-admin.mjs', import.meta.url));
const token = crypto.randomUUID();
const headers = { 'Content-Type': 'application/json', 'CF-Connecting-IP': '192.0.2.96', 'X-Guidance-Browser': crypto.randomUUID() };
let upstreamCalls = 0;
const options = {
    durableObjectsPersist: directory,
    workers: [{ name: 'quota-test', modules: true, rootPath: path.dirname(bundle), scriptPath: bundle,
        compatibilityDate: '2026-01-29', stripCfConnectingIp: false,
        durableObjects: { GUIDANCE_QUOTA: { className: 'GuidanceQuota', useSQLite: true } },
        bindings: { GUIDANCE_QUOTA_SECRET: 'runtime-test-key', GUIDANCE_QUOTA_ADMIN_TOKEN: token, OPENAI_API_KEY: 'mock-provider-key' },
        outboundService: request => {
            upstreamCalls++;
            if (new URL(request.url).pathname.endsWith('/embeddings')) return Response.json({ data: [{ embedding: Array(1536).fill(0.1) }] });
            return Response.json({ choices: [{ message: { content: 'Mock guidance.' }, finish_reason: 'stop' }] });
        } }]
};
const createRuntime = () => {
    const config = runtime.convertV4MiniflareOptions ? runtime.convertV4MiniflareOptions(options) : options;
    if (runtime.convertV4MiniflareOptions) config.resourcePersistencePath = directory;
    return new runtime.Miniflare(config);
};
let mf;
try {
    mf = createRuntime();
    const send = (body, extraHeaders = {}) => mf.dispatchFetch('https://worker.example/', {
        method: 'POST', headers: { ...headers, ...extraHeaders }, body: JSON.stringify(body)
    });
    const status = async extra => (await (await send({ type: 'guidance_quota' }, extra)).json()).quota;
    const question = () => send({ questionId: crypto.randomUUID(), messages: [{ role: 'user', content: 'Find courage?' }] });
    const initial = await (await send({ type: 'guidance_quota' })).json();
    assert.equal(initial.quota.remaining, 5);
    let url = (await mf.ready).origin;
    const admin = async (action, args = []) => {
        const { stdout } = await promisify(execFile)(process.execPath, [adminScript, action, '--url', url, '--key', initial.supportId, ...args], {
            env: { ...process.env, GUIDANCE_QUOTA_ADMIN_TOKEN: token }
        });
        return JSON.parse(stdout);
    };
    const unauthorized = await fetch(new URL('/quota/admin', url), { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'set', key: initial.supportId, limit: null, reason: 'Unauthorized test' }) });
    assert.equal(unauthorized.status, 401);
    const first = await Promise.all(Array.from({ length: 6 }, question));
    assert.deepEqual(first.map(reply => reply.status).sort(), [200, 200, 200, 200, 200, 429]);
    assert.equal(upstreamCalls, 5);
    assert.equal((await admin('inspect')).quota.used, 5);
    await admin('set', ['--limit', '20', '--reason', 'Runtime higher-limit test']);
    assert.equal((await status()).remaining, 15);
    assert.equal((await question()).status, 200);
    await admin('set', ['--limit', 'unlimited', '--reason', 'Runtime unlimited test']);
    assert.equal((await status()).limit, null);
    assert.equal((await question()).status, 200);
    await admin('revoke', ['--reason', 'Runtime revocation test']);
    assert.equal((await status()).used, 7);
    assert.equal((await question()).status, 429);
    await admin('set', ['--limit', '20', '--reason', 'Runtime expiry test', '--expires', new Date(Date.now() + 1500).toISOString()]);
    assert.equal((await status()).remaining, 13);
    await new Promise(resolve => setTimeout(resolve, 1600));
    assert.equal((await status()).limit, 5);
    assert.equal((await status()).remaining, 0);
    assert.equal((await status({ 'X-Guidance-Browser': crypto.randomUUID() })).remaining, 5);
    assert.equal((await status({ 'CF-Connecting-IP': '192.0.2.97' })).remaining, 5);
    const inspection = await admin('inspect');
    assert.deepEqual(inspection.audit.map(entry => entry.action), ['set', 'set', 'revoke', 'set', 'expire']);
    assert.equal(upstreamCalls, 7);
    const stagedHeaders = { 'CF-Connecting-IP': '192.0.2.98', 'X-Guidance-Browser': crypto.randomUUID() };
    const stagedQuestion = { questionId: crypto.randomUUID(), messages: [{ role: 'user', content: 'Find courage?' }] };
    assert.equal((await send({ type: 'embeddings', input: 'courage', questionId: stagedQuestion.questionId }, stagedHeaders)).status, 200);
    assert.equal((await send({ ...stagedQuestion, chatStage: 'rerank' }, stagedHeaders)).status, 200);
    assert.equal((await status(stagedHeaders)).used, 1);
    await mf.dispose();
    mf = createRuntime();
    url = (await mf.ready).origin;
    assert.equal((await status()).used, 7);
    assert.equal((await question()).status, 429);
    assert.equal((await admin('inspect')).audit.length, 5);
    assert.equal((await send({ ...stagedQuestion, chatStage: 'rerank' }, stagedHeaders)).status, 409);
    assert.equal((await send({ ...stagedQuestion, chatStage: 'answer' }, stagedHeaders)).status, 200);
    assert.equal((await send(stagedQuestion, stagedHeaders)).status, 409);
    assert.equal((await status(stagedHeaders)).used, 1);
    assert.equal(upstreamCalls, 10);
    console.log('PASS: SQLite concurrency, CLI inspect/grant/unlimited/revoke/expiry, browser/IP isolation, audit, ranking/answer stages and restart persistence; 10 mocked upstream calls.');
} finally {
    if (mf) await mf.dispose();
    await rm(directory, { recursive: true, force: true });
}
