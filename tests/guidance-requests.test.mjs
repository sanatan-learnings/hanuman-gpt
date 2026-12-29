import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../workers/cloudflare-worker.js';
import { quotaKey } from '../workers/guidance-quota.js';
import { quotaEnvironment } from './helpers/quota-worker.mjs';

const repository = 'https://api.github.com/repos/sanatan-learnings/hanuman-gpt-support';
function visitor() {
    const browser = crypto.randomUUID();
    const env = { ...quotaEnvironment(), GUIDANCE_REQUESTS_GITHUB_TOKEN: 'github-secret-sentinel',
        GUIDANCE_REQUESTS_TURNSTILE_SECRET: 'turnstile-secret-sentinel', GUIDANCE_REQUESTS_TURNSTILE_SITE_KEY: 'public-site-key' };
    return { env, browser, send: (body, headers = {}) => worker.fetch(new Request('https://worker.example/' + (body?.type === 'guidance_limit_request' ? 'quota/requests' : ''), { method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: 'https://hanumanji.ai', 'CF-Connecting-IP': '192.0.2.18',
            'X-Guidance-Browser': browser, ...headers }, body: JSON.stringify(body) }), env) };
}
const request = extra => ({ type: 'guidance_limit_request', requestId: crypto.randomUUID(), limit: 20, durationDays: 7,
    reason: 'I am studying the texts each evening.', consent: true, turnstileToken: 'verified-token', website: '', ...extra });
function upstream(t, options = {}) {
    const issues = [];
    const mock = t.mock.method(globalThis, 'fetch', async (url, init) => {
        if (url.includes('siteverify')) return Response.json(options.verification || { success: true, hostname: 'hanumanji.ai', action: 'guidance-limit-request' });
        assert.equal(init.headers.Authorization, 'Bearer github-secret-sentinel');
        if (url === repository) return Response.json({ private: options.private !== false });
        assert.equal(url, repository + '/issues');
        issues.push(JSON.parse(init.body));
        if (options.failNetwork) throw Error('Private provider error with secret-sentinel');
        return Response.json({ number: 17, html_url: repository + '/issues/17', token: 'private-reply' }, { status: options.issueStatus || 201 });
    });
    return { mock, issues };
}

test('a private issue gets the server-derived Support ID; no identifier, email or credentials are returned or stored in quota records', async t => {
    const { issues } = upstream(t), v = visitor();
    const body = request({ reason: 'Study request @everyone <script>alert(1)</script>' });
    const response = await v.send(body);
    assert.equal(response.status, 201);
    assert.deepEqual(await response.json(), { receipt: body.requestId });
    assert.equal(issues.length, 1);
    const key = await quotaKey(v.browser, '192.0.2.18', v.env.GUIDANCE_QUOTA_SECRET);
    assert.ok(issues[0].body.includes(key));
    assert.doesNotMatch(issues[0].body, /contact email|reader@example\.com/i);
    assert.match(issues[0].body, /＠everyone &lt;script&gt;/);
    assert.doesNotMatch(issues[0].body, /github-secret|turnstile-secret|192\.0\.2\.18/);
    const stored = JSON.stringify([...v.env.stores.get(key).data]);
    assert.doesNotMatch(stored, /reader@example|Study request|script|github-secret/);
    const status = await (await v.send({ type: 'guidance_quota' })).json();
    assert.equal(status.quota.used, 0);
    assert.equal(status.supportId, undefined);
    assert.ok(!JSON.stringify(status).includes(key));
    assert.deepEqual(status.requestForm, { enabled: true, siteKey: 'public-site-key' });
});

test('disabled intake never exposes secrets or calls GitHub', async t => {
    const v = visitor(); delete v.env.GUIDANCE_REQUESTS_GITHUB_TOKEN;
    const calls = t.mock.method(globalThis, 'fetch', () => { throw Error('No call expected'); });
    const status = await (await v.send({ type: 'guidance_quota' })).json();
    assert.deepEqual(status.requestForm, { enabled: false, siteKey: null });
    assert.equal((await v.send(request())).status, 503);
    assert.equal(calls.mock.callCount(), 0);
});

test('invalid input, forged identifiers/destinations, missing consent and honeypots never create issues', async t => {
    const v = visitor();
    const calls = t.mock.method(globalThis, 'fetch', () => { throw Error('No call expected'); });
    for (const extra of [{ limit: null }, { limit: 1000000 }, { durationDays: 999 }, { reason: 'short' }, { reason: 'x'.repeat(501) },
        { email: 'reader@example.com' }, { consent: false }, { website: 'spam' }, { requestId: 'bad' },
        { supportId: 'forged' }, { key: 'forged' }, { repo: 'other/private' }, { title: 'arbitrary' }, { turnstileToken: '' }]) {
        assert.equal((await v.send(request(extra))).status, 400);
    }
    for (const Origin of ['https://hanumanji.ai.attacker.example', 'https://unknown.example', 'null']) {
        assert.equal((await v.send(request(), { Origin })).status, 403);
    }
    assert.equal(calls.mock.callCount(), 0);
});

test('failed verification and mismatched hostname/action cannot reach the issue API', async t => {
    for (const verification of [{ success: false }, { success: true, hostname: 'attacker.example', action: 'guidance-limit-request' },
        { success: true, hostname: 'hanumanji.ai', action: 'other-form' }]) {
        const { mock, issues } = upstream(t, { verification });
        assert.equal((await visitor().send(request())).status, 400);
        assert.equal(issues.length, 0);
        assert.equal(mock.mock.callCount(), 1);
        mock.mock.restore();
    }
});

test('a repository made public fails closed before any private request details are posted', async t => {
    const { issues } = upstream(t, { private: false });
    assert.equal((await visitor().send(request())).status, 503);
    assert.equal(issues.length, 0);
});

test('out-of-order concurrent submissions create one issue; confirmed retries return a receipt without a duplicate post', async t => {
    const { issues } = upstream(t), v = visitor(), body = request();
    const submissions = Array.from({ length: 8 }, (_, n) => n ? request() : body);
    // Model the first request taking longer before admission, without a timer.
    let releaseFirst;
    const firstReady = new Promise(resolve => { releaseFirst = resolve; });
    const pending = submissions.map((submission, index) => index
        ? v.send(submission) : firstReady.then(() => v.send(submission)));
    await Promise.race(pending.slice(1));
    releaseFirst();
    const replies = await Promise.all(pending);
    assert.equal(replies.filter(reply => reply.status === 201).length, 1);
    assert.equal(replies.filter(reply => reply.status === 429).length, 7);
    assert.equal(replies[0].status, 429);
    // Asynchronous work before admission can finish in any order. Retry the
    // request actually accepted, rather than assuming the first call won.
    const accepted = submissions[replies.findIndex(reply => reply.status === 201)];
    assert.deepEqual(await replies.find(reply => reply.status === 201).json(), { receipt: accepted.requestId });
    const repeated = await v.send(accepted);
    assert.equal(repeated.status, 200);
    assert.deepEqual(await repeated.json(), { receipt: accepted.requestId, duplicate: true });
    assert.equal(issues.length, 1);
});

test('ambiguous GitHub failures cannot cause automatic duplicate issue creation', async t => {
    const { issues } = upstream(t, { failNetwork: true }), v = visitor();
    const response = await v.send(request());
    assert.equal(response.status, 503);
    assert.equal((await response.json()).error.type, 'request_uncertain');
    assert.equal((await v.send(request())).status, 429);
    assert.equal(issues.length, 1);
});

test('explicit GitHub rejections permit bounded retries after a cooldown, with safe errors', async t => {
    let now = Date.now(); t.mock.method(Date, 'now', () => now);
    const { issues } = upstream(t, { issueStatus: 403 }), v = visitor();
    for (let i = 0; i < 3; i++) {
        const failure = await v.send(request());
        assert.equal(failure.status, 503);
        assert.doesNotMatch(await failure.text(), /private-reply|secret-sentinel|github\.com/);
        assert.equal((await v.send(request())).status, 429);
        now += 300001;
    }
    assert.equal((await v.send(request())).status, 429);
    assert.equal(issues.length, 3);
    now += 86400000;
    assert.equal((await v.send(request())).status, 503);
    assert.equal(issues.length, 4);
});

test('intake leaves inference quota and telemetry untouched and the retention alarm removes its identifier', async t => {
    let now = Date.now(); t.mock.method(Date, 'now', () => now);
    const events = [];
    t.mock.method(console, 'log', event => events.push(event));
    upstream(t);
    const v = visitor();
    assert.equal((await v.send(request())).status, 201);
    const key = await quotaKey(v.browser, '192.0.2.18', v.env.GUIDANCE_QUOTA_SECRET);
    const object = v.env.GUIDANCE_QUOTA.get(key);
    assert.ok(v.env.stores.get(key).data.has('intake'));
    now += 86400001;
    await object.alarm();
    assert.equal(v.env.stores.get(key).data.has('intake'), false);
    assert.deepEqual(events, []);
});

test('streamed oversized request bodies are rejected before parsing or external calls', async t => {
    const calls = t.mock.method(globalThis, 'fetch', () => { throw Error('No call expected'); });
    const v = visitor();
    const response = await worker.fetch(new Request('https://worker.example/quota/requests', {
        method: 'POST', duplex: 'half', headers: { 'Content-Type': 'application/json' },
        body: new ReadableStream({ start(controller) { controller.enqueue(new TextEncoder().encode('x'.repeat(8193))); controller.close(); } })
    }), v.env);
    assert.equal(response.status, 413);
    assert.equal(calls.mock.callCount(), 0);
});
