import test from 'node:test';
import assert from 'node:assert/strict';
import { createBrowserReporter } from '../assets/js/operational-client.mjs';
import providers from '../_data/embedding-providers.json' with { type: 'json' };

const event = { event: 'index_load', provider: 'openai', model: 'text-embedding-3-small', outcome: 'failure', duration_ms: 50, mode: 'worker' };
const settle = () => new Promise(resolve => setImmediate(resolve));

test('reporter sends only bounded fields without cookies, referrer or URL query data', async () => {
    const calls = [];
    const report = createBrowserReporter({ enabled: true, workerUrl: 'https://worker.example/?private=query#secret', providers,
        send: (url, init) => {
            calls.push({ url, init });
            return Promise.resolve(init.method === 'GET' ? Response.json({ operational_telemetry: 1 }) : new Response(null, { status: 204 }));
        } });
    report(event);
    await settle();
    assert.equal(calls.length, 2);
    for (const { url, init } of calls) {
        assert.equal(url, 'https://worker.example/telemetry');
        assert.equal(init.credentials, 'omit');
        assert.equal(init.referrerPolicy, 'no-referrer');
    }
    assert.equal(calls[0].init.method, 'GET');
    assert.deepEqual(JSON.parse(calls[1].init.body), event);
    report({ ...event, question: 'private-question' });
    await settle();
    assert.equal(calls.length, 2);
});

test('disabled/direct mode, failed delivery and exhausted budget never affect the caller', async () => {
    let count = 0;
    const send = (_, options) => {
        if (options.method === 'GET') return Response.json({ operational_telemetry: 1 });
        count++; throw Error('Network failure');
    };
    for (const config of [{ enabled: false, workerUrl: 'https://worker.example' }, { enabled: true, workerUrl: '' }]) {
        const report = createBrowserReporter({ ...config, providers, send });
        assert.doesNotThrow(() => report(event));
    }
    await settle();
    assert.equal(count, 0);
    const report = createBrowserReporter({ enabled: true, workerUrl: 'https://worker.example', providers, send, maxEvents: 2 });
    for (let i = 0; i < 4; i++) assert.doesNotThrow(() => report(event));
    await settle();
    assert.equal(count, 2);
    const reject = createBrowserReporter({ enabled: true, workerUrl: 'https://worker.example', providers, send: () => Promise.reject(Error('Offline')) });
    reject(event);
    await settle();
});

test('legacy Workers or unavailable telemetry receive one capability GET and no inference-like POSTs', async () => {
    for (const response of [new Response(null, { status: 405 }), Response.json({ unrelated: true }), Response.json({ operational_telemetry: 2 })]) {
        const methods = [];
        const report = createBrowserReporter({ enabled: true, workerUrl: 'https://legacy.example', providers,
            send: (_, options) => { methods.push(options.method); return response; } });
        for (let i = 0; i < 5; i++) report(event);
        await settle();
        assert.deepEqual(methods, ['GET']);
    }
});
