import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import chatProviders from '../_data/chat-providers.json' with { type: 'json' };
import embeddingProviders from '../_data/embedding-providers.json' with { type: 'json' };
import embeddingIndexes from '../_data/embedding-indexes.json' with { type: 'json' };
import * as embeddingProtocol from '../assets/js/embedding-protocol.mjs';
import * as chatProtocol from '../assets/js/chat-protocol.mjs';
import { buildSystemPrompt } from '../assets/js/chat-prompt.mjs';
const source = fs.readFileSync(new URL('../assets/js/guidance.js', import.meta.url), 'utf8').replace(/^import .*?;\n/gm, '');
function browser(saved = {}, extraModel = false, direct = false) {
    const providers = structuredClone(embeddingProviders), indexes = structuredClone(embeddingIndexes);
    if (extraModel) {
        providers.openai.models['test-alternate'] = { name: 'Alternate test model', dimensions: 2, index: 'test-alternate' };
        indexes['test-alternate'] = { provider: 'openai', model: 'test-alternate', dimensions: 2, index_path: '/test-index.json' };
    }
    const storage = new Map(Object.entries(saved)), elements = new Map();
    for (const id of ['runtimeProviderSelect', 'runtimeEmbeddingModelSelect', 'runtimeProviderLabel', 'runtimeModelLabel', 'runtimeConfigStatus']) {
        elements.set(id, { value: '', style: {}, options: [], replaceChildren() { this.options = []; }, appendChild(option) { this.options.push(option); } });
    }
    const context = vm.createContext({
        window: { EMBEDDINGS_CONFIG: { provider: 'openai', model: 'text-embedding-3-small', providers, indexes }, CHAT_CONFIG: { provider: 'nvidia-api', model: 'nvidia/nemotron-3.5-lightning-30b-a3b', providers: chatProviders, workerUrl: direct ? '' : 'http://worker.local' }, addEventListener() {} },
        document: { readyState: 'loading', addEventListener() {}, getElementById: id => elements.get(id), createElement: () => ({}) },
        localStorage: { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) },
        ...embeddingProtocol, ...chatProtocol, buildSystemPrompt, setTimeout() {}, clearTimeout() {}, console,
        fetch: async () => { throw Error('Unexpected network request'); }
    });
    vm.runInContext(source, context);
    const run = code => vm.runInContext(code, context);
    context.showError = () => {};
    context.fetch = async url => {
        const file = String(url);
        if (file === '/test-index.json') return Response.json({ files: [{ path: '/test-data.json' }] });
        if (file === '/test-data.json') return Response.json({ provider: 'openai', model: 'test-alternate', dimensions: 2, verses: { en: [{ embedding: [1, 2] }], hi: [] } });
        return Response.json(JSON.parse(fs.readFileSync(new URL('..' + file, import.meta.url))));
    };
    return { context, elements, storage, run };
}

test('fresh default, legacy provider preferences and corrupt saved models resolve to compatible indexes', () => {
    const fresh = browser();
    assert.equal(fresh.run('runtimeEmbeddingsConfig.model'), 'text-embedding-3-small');
    for (const malformed of ['invalid', 'null', '[]', '{"huggingface":"missing"}']) {
        const b = browser({ hc_embeddings_provider_override: 'huggingface', hc_embeddings_model_overrides: malformed });
        assert.equal(b.run('runtimeEmbeddingsConfig.model'), embeddingProviders.huggingface.default_model);
        assert.match(b.run('runtimeEmbeddingsConfig.indexPath'), /huggingface/);
    }
    const invalid = browser({ hc_embeddings_provider_override: '__proto__' });
    assert.equal(invalid.run('runtimeEmbeddingsConfig.provider'), 'openai');
});

test('non-string saved model values recover to the configured model without aborting initialization', () => {
    for (const invalid of [['text-embedding-3-small'], {}, 1536, true, null]) {
        const b = browser({ hc_embeddings_provider_override: 'openai', hc_embeddings_model_overrides: JSON.stringify({ openai: invalid }) });
        assert.equal(b.run('runtimeEmbeddingsConfig.model'), 'text-embedding-3-small');
        assert.equal(b.run('runtimeChatConfig.model'), 'nvidia/nemotron-3.5-lightning-30b-a3b');
    }
});

test('separate selectors remember a non-default model and its index without changing chat', async () => {
    const b = browser({}, true);
    b.context.populateEmbeddingModels();
    assert.equal(b.elements.get('runtimeEmbeddingModelSelect').options.length, 2);
    b.run("conversationHistory = [{role: 'user', content: 'Earlier question'}]");
    const chatModel = b.run('runtimeChatConfig.model');
    b.elements.get('runtimeEmbeddingModelSelect').value = 'test-alternate';
    await b.context.applyRuntimeEmbeddingModelSelection();
    assert.equal(b.run('runtimeEmbeddingsConfig.indexPath'), '/test-index.json');
    assert.equal(b.run('embeddingsData.dimensions'), 2);
    b.elements.get('runtimeProviderSelect').value = 'huggingface';
    await b.context.applyRuntimeProviderSelection();
    assert.equal(b.elements.get('runtimeEmbeddingModelSelect').options.length, 1);
    assert.equal(b.run('embeddingsData.dimensions'), 768);
    b.elements.get('runtimeProviderSelect').value = 'openai';
    await b.context.applyRuntimeProviderSelection();
    assert.equal(b.run('runtimeEmbeddingsConfig.model'), 'test-alternate');
    assert.equal(b.run('runtimeChatConfig.model'), chatModel);
    assert.equal(b.run('conversationHistory[0].content'), 'Earlier question');
    const restored = browser(Object.fromEntries(b.storage), true);
    assert.equal(restored.run('runtimeEmbeddingsConfig.model'), 'test-alternate');
});

test('switching clears old vectors immediately and blocks another switch while loading or answering', async () => {
    const b = browser();
    b.run("embeddingsData = { marker: true }; isProcessing = true");
    b.elements.get('runtimeProviderSelect').value = 'huggingface';
    await b.context.applyRuntimeProviderSelection();
    assert.equal(b.run('runtimeEmbeddingsConfig.provider'), 'openai');
    b.run('isProcessing = false');
    let finish;
    b.context.fetch = () => new Promise(resolve => { finish = resolve; });
    b.elements.get('runtimeProviderSelect').value = 'huggingface';
    const pending = b.context.applyRuntimeProviderSelection();
    assert.equal(b.run('embeddingsData'), null);
    b.elements.get('runtimeProviderSelect').value = 'openai';
    await b.context.applyRuntimeProviderSelection();
    assert.equal(b.run('runtimeEmbeddingsConfig.provider'), 'huggingface');
    finish(new Response('', { status: 503 }));
    await pending;
    assert.equal(b.run('isLoadingEmbeddings'), false);
    assert.equal(b.run('embeddingsData'), null);
});

test('every collection is checked: a mismatched second file cannot mix into the active index', async () => {
    const b = browser({}, true);
    b.context.fetch = async url => {
        if (url === '/test-index.json') return Response.json({ files: [{ path: '/first' }, { path: '/second' }] });
        return Response.json({ provider: 'openai', model: url === '/first' ? 'test-alternate' : 'different-model', dimensions: 2, verses: { en: [{ embedding: [1, 2] }] } });
    };
    const selected = embeddingProtocol.resolveEmbeddingModel(b.run('PROVIDER_CONFIG_MAP'), b.run('EMBEDDINGS_CONFIG.indexes'), 'openai', 'test-alternate');
    await assert.rejects(b.context.loadEmbeddingsFromManifest('/test-index.json', selected), /model mismatch/);
});

test('query requests use selected model and validate dimensions in Worker and direct browser modes', async () => {
    for (const direct of [false, true]) {
        const b = browser({}, true, direct);
        b.run("runtimeEmbeddingsConfig = resolveEmbeddingModel(PROVIDER_CONFIG_MAP, EMBEDDINGS_CONFIG.indexes, 'openai', 'test-alternate'); apiKey = 'user-key'");
        b.context.fetch = async (url, init) => {
            const body = JSON.parse(init.body);
            assert.equal(body.model, 'test-alternate');
            assert.equal(body.input, 'courage');
            assert.equal(body.type, direct ? undefined : 'embeddings');
            assert.equal(url, direct ? 'https://api.openai.com/v1/embeddings' : 'http://worker.local');
            if (direct) assert.equal(init.headers.Authorization, 'Bearer user-key');
            return Response.json({ data: [{ embedding: [1, 2] }] });
        };
        assert.deepEqual(await b.context.getQueryEmbedding('courage'), [1, 2]);
        b.context.fetch = async () => Response.json({ data: [{ embedding: [1] }] });
        await assert.rejects(b.context.getQueryEmbedding('courage'), /Invalid embedding vector/);
    }
});


test('disabled NVIDIA preferences recover to OpenAI and browser-key mode cannot send it another provider key', async () => {
    const saved = browser({ hc_embeddings_provider_override: 'nvidia-api' });
    assert.equal(saved.run('runtimeEmbeddingsConfig.provider'), 'openai');
    const direct = browser({}, false, true);
    direct.run("PROVIDER_CONFIG_MAP['nvidia-api'].enabled = true; runtimeEmbeddingsConfig = resolveEmbeddingModel(PROVIDER_CONFIG_MAP, EMBEDDINGS_CONFIG.indexes, 'nvidia-api'); apiKey = 'openai-private-key'");
    let called = false;
    direct.context.fetch = async () => { called = true; throw Error('Unexpected request'); };
    await assert.rejects(direct.context.getQueryEmbedding('x'), /requires the configured Worker/);
    assert.equal(called, false);
});
