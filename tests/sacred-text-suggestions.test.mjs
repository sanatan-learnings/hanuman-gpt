import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../workers/cloudflare-worker.js';
import { quotaKey } from '../workers/guidance-quota.js';
import { quotaEnvironment } from './helpers/quota-worker.mjs';

const destination = 'https://api.github.com/repos/sanatan-learnings/hanuman-gpt/issues';
const origin = 'https://hanumanji.ai';
const ip = '192.0.2.42';

function setup(t, verification = { success: true, hostname: 'hanumanji.ai', action: 'sacred-text-suggestion' }) {
    const env = {
        ...quotaEnvironment(),
        SACRED_TEXT_SUGGESTIONS_GITHUB_TOKEN: 'public-issues-token',
        GUIDANCE_REQUESTS_GITHUB_TOKEN: 'private-support-token',
        GUIDANCE_REQUESTS_TURNSTILE_SITE_KEY: 'public-widget-key',
        GUIDANCE_REQUESTS_TURNSTILE_SECRET: 'widget-secret'
    };
    const issues = [];
    const upstream = t.mock.method(globalThis, 'fetch', async (url, options) => {
        if (url.endsWith('/siteverify')) {
            assert.equal(JSON.parse(options.body).secret, 'widget-secret');
            return Response.json(verification);
        }
        assert.equal(url, destination);
        assert.equal(options.headers.Authorization, 'Bearer public-issues-token');
        issues.push(JSON.parse(options.body));
        return Response.json({ number: 1 }, { status: 201 });
    });
    const send = (body, headers = {}) => worker.fetch(new Request('https://worker.example/sacred-text-suggestions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: origin, 'CF-Connecting-IP': ip, ...headers },
        body: JSON.stringify(body)
    }), env);
    return { env, send, upstream, issues };
}

function sample(overrides = {}) {
    return {
        type: 'suggestion', requestId: crypto.randomUUID(), name: 'Hanuman hymn @everyone', language: 'Sanskrit',
        source: 'Public source <tag>', consent: true, website: '', turnstileToken: 'verified-token', ...overrides
    };
}

test('the form is enabled only with its own GitHub credential and returns only the public widget key', async t => {
    const { env, send, upstream } = setup(t);
    assert.deepEqual(await (await send({ type: 'config' })).json(), {
        enabled: true, siteKey: 'public-widget-key', supportsAttribution: true
    });
    delete env.SACRED_TEXT_SUGGESTIONS_GITHUB_TOKEN;
    assert.deepEqual(await (await send({ type: 'config' })).json(), {
        enabled: false, siteKey: null, supportsAttribution: false
    });
    assert.equal((await send(sample())).status, 503);
    assert.equal(upstream.mock.callCount(), 0);
});

test('anonymous suggestions post literal text to the public repo without storing it or using Guidance quota', async t => {
    const { env, send, issues } = setup(t);
    const body = sample();
    const responses = await Promise.all([send(body), send(sample()), send(sample())]);
    assert.deepEqual(responses.map(response => response.status).sort(), [201, 429, 429]);
    assert.equal(issues.length, 1);
    assert.match(issues[0].title, /Hanuman hymn ＠everyone/);
    assert.match(issues[0].body, /<pre>Public source &lt;tag&gt;<\/pre>/);
    assert.doesNotMatch(JSON.stringify(issues[0]), /@everyone|192\.0\.2\.42|private-support-token|Suggested by/);

    const receipt = await responses.find(response => response.status === 201).json();
    assert.deepEqual(await (await send({ ...body, requestId: receipt.receipt })).json(), receipt);
    assert.equal(issues.length, 1);
    const key = await quotaKey('sacred-text-suggestion', ip, env.GUIDANCE_QUOTA_SECRET);
    assert.equal(env.stores.size, 1);
    assert.deepEqual([...env.stores.get(key).data.keys()], ['intake']);
    assert.doesNotMatch(JSON.stringify([...env.stores.get(key).data]), /Hanuman hymn|Sanskrit|Public source/);
});

test('invalid fields, oversized bodies and foreign origins fail before any upstream requests', async t => {
    const { send, upstream } = setup(t);
    for (const invalid of [{ consent: false }, { name: '   ' }, { source: 'x'.repeat(401) },
        { repo: 'other-repo' }, { email: 'reader@example.test' }, { website: 'bot' }, { language: 'Hi\nHeading' },
        { attribution: 'x'.repeat(81) }, { attribution: null }, { attribution: 'Reader\nHeading' }]) {
        assert.equal((await send(sample(invalid))).status, 400);
    }
    assert.equal((await send(sample({ source: 'x'.repeat(9000) }))).status, 413);
    assert.equal((await send(sample(), { Origin: 'https://hanumanji.ai.example' })).status, 403);
    assert.equal(upstream.mock.callCount(), 0);
});

test('an optional public credit is included as literal text only when supplied', async t => {
    const { send, env, issues } = setup(t);
    const credit = '  Reader @everyone <fan>  ';
    assert.equal((await send(sample({ attribution: credit }))).status, 201);
    assert.match(issues[0].body, /### Suggested by\n<pre>Reader ＠everyone &lt;fan&gt;<\/pre>/);
    const key = await quotaKey('sacred-text-suggestion', ip, env.GUIDANCE_QUOTA_SECRET);
    assert.doesNotMatch(JSON.stringify([...env.stores.get(key).data]), /Reader/);

    assert.equal((await send(sample({ attribution: '  ' }), { 'CF-Connecting-IP': '192.0.2.43' })).status, 201);
    assert.doesNotMatch(issues[1].body, /Suggested by/);
});

test('a Turnstile token for the private Guidance form cannot file a public issue', async t => {
    const { send, issues } = setup(t, { success: true, hostname: 'hanumanji.ai', action: 'guidance-limit-request' });
    assert.equal((await send(sample())).status, 400);
    assert.equal(issues.length, 0);
});
