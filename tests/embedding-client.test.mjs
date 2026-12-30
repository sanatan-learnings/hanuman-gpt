import * as guidanceSources from '../assets/js/guidance-sources.mjs';
import * as guidanceRetrieval from '../assets/js/guidance-retrieval.mjs';
import { createBrowserReporter } from '../assets/js/operational-client.mjs';
import { elapsed } from '../assets/js/operational-events.mjs';
import { createGuidanceIndexLoader } from '../assets/js/guidance-index.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { GuidanceQuotaClient } from '../assets/js/guidance-quota.mjs';
import chatProviders from '../_data/chat-providers.json' with { type: 'json' };
import embeddingProviders from '../_data/embedding-providers.json' with { type: 'json' };
import embeddingIndexes from '../_data/embedding-indexes.json' with { type: 'json' };
import * as embeddingProtocol from '../assets/js/embedding-protocol.mjs';
import * as chatProtocol from '../assets/js/chat-protocol.mjs';
import { buildSystemPrompt, buildRerankPrompt } from '../assets/js/chat-prompt.mjs';
const source = fs.readFileSync(new URL('../assets/js/guidance.js', import.meta.url), 'utf8').replace(/^import .*?;\n/gm, '');
function browser(saved = {}, extraModel = false, direct = false, options = {}) {
    const providers = structuredClone(embeddingProviders), indexes = structuredClone(embeddingIndexes);
    if (options.enableBedrock) providers['bedrock-cohere'].availability.selectable = true;
    if (extraModel) {
        providers.openai.models['test-alternate'] = { name: 'Alternate test model', dimensions: 2, index: 'test-alternate' };
        indexes['test-alternate'] = { provider: 'openai', model: 'test-alternate', dimensions: 2, index_path: '/test-index.json' };
    }
    const storage = new Map(Object.entries(saved)), elements = new Map();
    for (const id of ['runtimeProviderSelect', 'runtimeEmbeddingModelSelect', 'runtimeProviderLabel', 'runtimeModelLabel', 'runtimeConfigStatus',
        'embeddingProviderRecovery', 'embeddingProviderRecoveryEn', 'embeddingProviderRecoveryHi']) {
        elements.set(id, { value: '', style: {}, hidden: true, textContent: '', options: [], replaceChildren() { this.options = []; }, appendChild(option) { this.options.push(option); } });
    }
    const provider = options.defaultProvider || 'openai';
    const context = vm.createContext({
        createBrowserReporter, createGuidanceIndexLoader, elapsed, ...guidanceRetrieval, ...guidanceSources, buildRerankPrompt, AbortSignal,
        window: { GUIDANCE_CONFIG: options.guidance, GUIDANCE_COLLECTIONS: options.collections || {}, OPERATIONAL_TELEMETRY: { enabled: options.telemetry === true }, location: { search: options.lang === 'hi' ? '?lang=hi' : '' }, EMBEDDINGS_CONFIG: { provider, model: providers[provider].default_model, providers, indexes }, CHAT_CONFIG: { provider: 'nvidia-api', model: 'nvidia/nemotron-3.5-lightning-30b-a3b', providers: chatProviders, workerUrl: direct ? '' : 'http://worker.local' }, addEventListener() {} },
        document: { readyState: 'loading', addEventListener() {}, getElementById: id => elements.get(id), createElement: () => ({}) },
        localStorage: { getItem: key => storage.get(key) ?? null, setItem: (key, value) => { if (options.readOnlyStorage) throw Error('Read-only storage'); storage.set(key, value); } },
        ...embeddingProtocol, ...chatProtocol, buildSystemPrompt, GuidanceQuotaClient, crypto, URLSearchParams, setTimeout() {}, clearTimeout() {}, console,
        fetch: async () => { throw Error('Unexpected network request'); }
    });
    vm.runInContext(source, context);
    const run = code => vm.runInContext(code, context);
    context.showError = () => {};
    run('quotaClient().accept({ limit: 5, used: 0, remaining: 5, serverNow: Date.now(), resetAt: Date.now() + 86400000 })');
    return { context, elements, storage, run };
}

function fakeIndex(b, requests) {
    b.context.fetch = async url => {
        requests.push(url);
        const selection = b.run('runtimeEmbeddingsConfig');
        const identity = { provider: selection.provider, model: selection.model, dimensions: selection.profile.dimensions };
        const language = url.endsWith('.hi.json') ? 'hi' : 'en';
        const path = `/test-data.${language}.json`;
        if (url === path) return Response.json({ ...identity, language, verses: [{ embedding: Array(identity.dimensions).fill(1) }] });
        assert.equal(url, selection.indexPath.replace(/\.json$/u, `.${language}.json`));
        return Response.json({ ...identity, language, files: [{ path, count: 1, collection: 'hanuman-chalisa' }], background: [] });
    };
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
    const b = browser({}, true), requests = [];
    fakeIndex(b, requests);
    b.context.populateEmbeddingModels();
    assert.equal(b.elements.get('runtimeEmbeddingModelSelect').options.length, 2);
    b.run("conversationHistory = [{role: 'user', content: 'Earlier question'}]");
    const chatModel = b.run('runtimeChatConfig.model');
    b.elements.get('runtimeEmbeddingModelSelect').value = 'test-alternate';
    await b.context.applyRuntimeEmbeddingModelSelection();
    assert.equal(b.run('runtimeEmbeddingsConfig.indexPath'), '/test-index.json');
    assert.equal(requests.length, 0);
    const alt = await b.run("loadQuestionIndex(runtimeEmbeddingsConfig, 'en')");
    assert.equal(alt[0].embedding.length, 2);
    b.elements.get('runtimeProviderSelect').value = 'huggingface';
    await b.context.applyRuntimeProviderSelection();
    assert.equal(b.elements.get('runtimeEmbeddingModelSelect').options.length, 1);
    assert.equal(requests.length, 2);
    const hf = await b.run("loadQuestionIndex(runtimeEmbeddingsConfig, 'en')");
    assert.equal(hf[0].embedding.length, 768);
    b.elements.get('runtimeProviderSelect').value = 'openai';
    await b.context.applyRuntimeProviderSelection();
    assert.equal(b.run('runtimeEmbeddingsConfig.model'), 'test-alternate');
    assert.equal(await b.run("loadQuestionIndex(runtimeEmbeddingsConfig, 'en')"), alt);
    assert.equal(requests.length, 4);
    assert.equal(b.run('runtimeChatConfig.model'), chatModel);
    assert.equal(b.run('conversationHistory[0].content'), 'Earlier question');
    const restored = browser(Object.fromEntries(b.storage), true);
    assert.equal(restored.run('runtimeEmbeddingsConfig.model'), 'test-alternate');
});

test('switching is blocked while a question is being processed', async () => {
    const b = browser();
    b.run('isProcessing = true');
    b.elements.get('runtimeProviderSelect').value = 'huggingface';
    await b.context.applyRuntimeProviderSelection();
    assert.equal(b.run('runtimeEmbeddingsConfig.provider'), 'openai');
    b.run('isProcessing = false');
    b.elements.get('runtimeProviderSelect').value = 'huggingface';
    await b.context.applyRuntimeProviderSelection();
    assert.equal(b.run('runtimeEmbeddingsConfig.provider'), 'huggingface');
});

test('every collection is checked: a mismatched second file cannot mix into the active index', async () => {
    const model = { provider: 'openai', model: 'test-alternate', dimensions: 2 };
    const load = createGuidanceIndexLoader({ collections: {}, fetchJson: async url => url === '/test-index.en.json'
        ? { ...model, language: 'en', files: [{ path: '/first', count: 1 }, { path: '/second', count: 1 }], background: [] }
        : { ...model, model: url === '/first' ? model.model : 'different-model', language: 'en', verses: [{ embedding: [1, 2] }] }
    });
    await assert.rejects(load({ ...model, indexPath: '/test-index.json', profile: model }, 'en'), /model mismatch/);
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
        assert.deepEqual(await b.run("getQueryEmbedding('courage', runtimeEmbeddingsConfig)"), [1, 2]);
        b.context.fetch = async () => Response.json({ data: [{ embedding: [1] }] });
        await assert.rejects(b.run("getQueryEmbedding('courage', runtimeEmbeddingsConfig)"), /Invalid embedding vector/);
    }
});

test('Bedrock remains visible and disabled with a localized availability label', () => {
    for (const lang of ['en', 'hi']) {
        const b = browser({}, false, false, { lang });
        b.context.initRuntimeConfigPanel();
        const choices = b.elements.get('runtimeProviderSelect').options;
        assert.equal(choices.length, Object.keys(embeddingProviders).length);
        const bedrock = choices.find(option => option.value === 'bedrock-cohere');
        assert.equal(bedrock.disabled, true);
        assert.ok(bedrock.textContent.includes(embeddingProviders['bedrock-cohere'].availability.label[lang]));
        assert.equal(choices.find(option => option.value === 'openai').disabled, false);
        assert.equal(choices.find(option => option.value === 'huggingface').disabled, false);
        assert.equal(b.elements.get('embeddingProviderRecovery').hidden, true);
    }
});

test('saved disabled preferences recover to the enabled default and explain recovery in both languages', () => {
    const rememberedModels = JSON.stringify({ openai: 'test-alternate', huggingface: embeddingProviders.huggingface.default_model });
    const b = browser({ hc_embeddings_provider_override: 'bedrock-cohere', hc_embeddings_model_overrides: rememberedModels }, true);
    b.context.initRuntimeConfigPanel();
    assert.equal(b.run('runtimeEmbeddingsConfig.provider'), 'openai');
    assert.equal(b.run('runtimeEmbeddingsConfig.model'), 'test-alternate');
    assert.equal(b.storage.get('hc_embeddings_provider_override'), 'openai');
    assert.equal(b.storage.get('hc_embeddings_model_overrides'), rememberedModels);
    assert.equal(b.elements.get('runtimeProviderSelect').value, 'openai');
    assert.equal(b.elements.get('embeddingProviderRecovery').hidden, false);
    assert.match(b.elements.get('embeddingProviderRecoveryEn').textContent, /Amazon Bedrock.*unavailable.*Using OpenAI/);
    assert.ok(b.elements.get('embeddingProviderRecoveryEn').textContent.includes(embeddingProviders['bedrock-cohere'].availability.reason.en));
    assert.match(b.elements.get('embeddingProviderRecoveryHi').textContent, /उपलब्ध नहीं.*OpenAI/);
    assert.equal(b.run('runtimeChatConfig.model'), 'nvidia/nemotron-3.5-lightning-30b-a3b');
});

test('recovery respects a different enabled configured default and survives read-only storage', () => {
    for (const readOnlyStorage of [false, true]) {
        const b = browser({ hc_embeddings_provider_override: 'bedrock-cohere' }, false, false,
            { defaultProvider: 'huggingface', readOnlyStorage });
        assert.equal(b.run('runtimeEmbeddingsConfig.provider'), 'huggingface');
        assert.equal(b.run('runtimeEmbeddingsConfig.model'), embeddingProviders.huggingface.default_model);
        b.context.initRuntimeConfigPanel();
        assert.equal(b.elements.get('embeddingProviderRecovery').hidden, false);
        assert.match(b.elements.get('embeddingProviderRecoveryEn').textContent, /Using Hugging Face/);
    }
});

test('disabled selection cannot be applied, loaded, or queried through client state', async () => {
    const b = browser();
    let requests = 0;
    b.context.fetch = async () => { requests++; throw Error('Unexpected disabled-provider request'); };
    b.elements.get('runtimeProviderSelect').value = 'bedrock-cohere';
    await b.context.applyRuntimeProviderSelection();
    assert.equal(b.run('runtimeEmbeddingsConfig.provider'), 'openai');
    assert.equal(b.storage.has('hc_embeddings_provider_override'), false);
    assert.equal(b.elements.get('runtimeProviderSelect').value, 'openai');
    assert.match(b.elements.get('runtimeConfigStatus').textContent, /validation pending/);
    b.run("runtimeEmbeddingsConfig = resolveEmbeddingModel(PROVIDER_CONFIG_MAP, EMBEDDINGS_CONFIG.indexes, 'bedrock-cohere')");
    await b.context.applyRuntimeEmbeddingModelSelection();
    await assert.rejects(b.run("getQueryEmbedding('courage', runtimeEmbeddingsConfig)"), /validation pending/);
    await assert.rejects(b.run("loadQuestionIndex(runtimeEmbeddingsConfig, 'hi')"), /validation pending/);
    assert.equal(requests, 0);
});

test('enabled saved choices are preserved and selecting HF clears the old recovery notice', async () => {
    const saved = browser({ hc_embeddings_provider_override: 'huggingface' });
    saved.context.initRuntimeConfigPanel();
    assert.equal(saved.run('runtimeEmbeddingsConfig.provider'), 'huggingface');
    assert.equal(saved.elements.get('embeddingProviderRecovery').hidden, true);
    const b = browser({ hc_embeddings_provider_override: 'bedrock-cohere' });
    b.context.initRuntimeConfigPanel();
    b.elements.get('runtimeProviderSelect').value = 'huggingface';
    await b.context.applyRuntimeProviderSelection();
    assert.equal(b.run('runtimeEmbeddingsConfig.provider'), 'huggingface');
    assert.equal(b.run('runtimeEmbeddingsConfig.profile.dimensions'), 768);
    assert.equal(b.elements.get('embeddingProviderRecovery').hidden, true);
});

test('a deliberate configuration flag can re-enable the existing Bedrock adapter and saved selection', () => {
    const b = browser({ hc_embeddings_provider_override: 'bedrock-cohere' }, false, false, { enableBedrock: true });
    b.context.initRuntimeConfigPanel();
    assert.equal(b.run('runtimeEmbeddingsConfig.provider'), 'bedrock-cohere');
    assert.equal(b.elements.get('runtimeProviderSelect').options.find(option => option.value === 'bedrock-cohere').disabled, false);
    assert.equal(b.elements.get('embeddingProviderRecovery').hidden, true);
});

function telemetryBrowser() {
    const b = browser({}, true, false, { telemetry: true });
    const events = [];
    b.context.fetch = async (url, init) => {
        assert.equal(url, 'http://worker.local/telemetry');
        if (init.method === 'GET') return Response.json({ operational_telemetry: 1 });
        events.push(JSON.parse(init.body));
        // Delivery failure must not change retrieval or UI state.
        throw Error('Telemetry unavailable');
    };
    return { ...b, events };
}

test('index load telemetry records success and failure without retaining stale vectors', async () => {
    const b = telemetryBrowser();
    const telemetryFetch = b.context.fetch;
    fakeIndex(b, []);
    const fetchIndex = b.context.fetch;
    b.context.fetch = (url, options) => url.startsWith('http://') ? telemetryFetch(url, options) : fetchIndex(url, options);
    await b.run("loadQuestionIndex(runtimeEmbeddingsConfig, 'en')");
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(b.events.length, 1);
    assert.equal(b.events[0].event, 'index_load');
    assert.equal(b.events[0].outcome, 'success');
    b.context.fetch = (url, options) => url.startsWith('http://') ? telemetryFetch(url, options) : Promise.reject(Error('private-index-error'));
    await assert.rejects(b.run("loadQuestionIndex(runtimeEmbeddingsConfig, 'hi')"), /private-index-error/);
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(b.events.length, 2);
    assert.equal(b.events[1].outcome, 'failure');
    await b.run("loadQuestionIndex(runtimeEmbeddingsConfig, 'en')");
    assert.equal(b.events.length, 2);
    b.context.fetch = (url, options) => url.startsWith('http://') ? telemetryFetch(url, options) : fetchIndex(url, options);
    await b.run("loadQuestionIndex(runtimeEmbeddingsConfig, 'hi')");
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(b.events.length, 3);
    assert.equal(b.events[2].outcome, 'success');
    assert.doesNotMatch(JSON.stringify(b.events), /private-index-error/);
});

test('a failed first index load preserves the submitted question and any new draft without using quota', async () => {
    const question = 'How can I find courage?';
    for (const draft of ['', 'How can I be more patient?']) {
        const b = browser();
        const input = { value: question };
        b.elements.set('queryInput', input);
        for (const fn of ['updateSendButton', 'scrollToBottom', 'showLoading', 'hideLoading']) b.context[fn] = () => {};
        let removed = false, metered = false, error;
        b.context.addMessage = () => ({ remove: () => { removed = true; } });
        b.context.loadQuestionIndex = async () => {
            input.value = draft;
            throw Error('Index unavailable');
        };
        b.context.getQueryEmbedding = () => { metered = true; };
        b.context.showError = message => { error = message; };
        await b.context.handleSendQuery();
        assert.equal(metered, false);
        assert.equal(removed, !draft);
        assert.equal(input.value, draft || question);
        assert.match(error, /send your question again/);
    }
});

function verifiedFlow(b) {
    b.context.verifyGuidanceCandidates = async verses => ({ sources: verses.map(verse => ({
        id: `${verse.collection || 'hanuman-chalisa'}/${verse.url.split('/').filter(Boolean).at(-1)}`,
        collection: verse.collection || 'hanuman-chalisa', url: verse.url,
        label: 'Verified label', quote: 'Published translation'
    })), failed: [] });
    b.context.rerankGuidanceSources = async (_query, sources) => sources;
}

test('real query pipeline reports one bounded retrieval outcome across ranking and failure stages', async () => {
    for (const scenario of ['semantic', 'embedding_error', 'empty_embedding', 'retrieval_error', 'rerank_error', 'source_error', 'chat_error']) {
        const b = telemetryBrowser();
        verifiedFlow(b);
        b.run('quotaClient().accept({ limit: 5, used: 0, remaining: 5, serverNow: Date.now(), resetAt: Date.now() + 86400000 })');
        b.elements.set('queryInput', { value: 'private-question-sentinel' });
        for (const fn of ['updateSendButton', 'addMessage', 'scrollToBottom', 'showLoading', 'hideLoading']) b.context[fn] = () => {};
        b.context.detectLanguage = () => 'en';
        b.context.getCurrentLanguage = () => 'en';
        b.context.getQueryEmbedding = async () => {
            if (scenario === 'embedding_error') throw Error('private-error-sentinel');
            return scenario === 'empty_embedding' ? null : [1, 2];
        };
        const row = { url: '/chalisa/chaupai-26/', similarity: 1 };
        b.context.retrieveSemanticVerses = () => {
            if (scenario === 'retrieval_error') throw Error('private-error-sentinel');
            return { candidates: [row], selected: [row] };
        };
        b.context.retrieveKeywordVerses = () => ({ candidates: [row], selected: [row] });
        if (scenario === 'source_error') b.context.verifyGuidanceCandidates = async () => ({ sources: [], failed: ['hanuman-chalisa/chaupai-26'] });
        if (scenario === 'rerank_error') b.context.rerankGuidanceSources = async () => { throw Error('private-error-sentinel'); };
        b.context.getGuidance = async (_query, sources) => {
            if (scenario === 'chat_error') throw Error('private-error-sentinel');
            return { source_ids: [sources[0].id], reflection: 'private-answer-sentinel', practices: [], uncertainty: '' };
        };
        b.context.loadQuestionIndex = async () => [];
        b.run("apiKey = 'private-key-sentinel'");
        await b.context.handleSendQuery();
        await new Promise(resolve => setImmediate(resolve));
        assert.equal(b.events.length, 1, scenario);
        const event = b.events[0], retrievalFailed = ['retrieval_error', 'rerank_error', 'source_error'].includes(scenario);
        assert.equal(event.event, 'retrieval');
        assert.equal(event.outcome, retrievalFailed ? 'failure' : 'success');
        assert.equal(event.method, retrievalFailed ? 'none' : ['embedding_error', 'empty_embedding'].includes(scenario) ? 'keyword' : 'semantic');
        assert.equal(event.reason, retrievalFailed ? 'retrieval_failed' : scenario === 'embedding_error' ? 'query_embedding_failed' : scenario === 'empty_embedding' ? 'query_embedding_empty' : 'none');
        assert.equal(b.run('isProcessing'), false);
        assert.doesNotMatch(JSON.stringify(b.events), /private-/);
        if (scenario === 'semantic') assert.equal(b.run('conversationHistory.length'), 2);
        assert.equal(b.context.window.hanumanGuidanceDiagnostics, undefined);
    }
});

test('no candidates produce a bilingual message without a chat request or invented history', async () => {
    for (const lang of ['en', 'hi']) {
        const b = browser();
        const messages = [];
        b.elements.set('queryInput', { value: 'dishwasher pump' });
        for (const fn of ['updateSendButton', 'scrollToBottom', 'showLoading', 'hideLoading']) b.context[fn] = () => {};
        b.context.addMessage = (...args) => messages.push(args);
        b.context.detectLanguage = () => lang;
        b.context.getQueryEmbedding = async () => [1, 0];
        b.context.retrieveSemanticVerses = () => ({ candidates: [], selected: [] });
        b.context.getGuidance = async () => { throw Error('Chat must not be called for empty context'); };
        b.context.loadQuestionIndex = async () => [];
        await b.context.handleSendQuery();
        assert.equal(messages.length, 2);
        assert.equal(messages[1][0], 'assistant');
        assert.match(messages[1][1].uncertainty, lang === 'hi' ? /विश्वसनीय/ : /couldn’t reliably/);
        assert.equal(b.run('conversationHistory.length'), 0);
        assert.equal(b.run('isProcessing'), false);
    }
});

test('configured dense-only limits reach the answer and only actual citations reach the UI', async () => {
    for (const limit of [2, 6]) {
        const b = browser({}, false, false, { guidance: { context_verse_limit: limit, rerank_enabled: false } });
        verifiedFlow(b);
        b.elements.set('queryInput', { value: 'courage' });
        for (const fn of ['updateSendButton', 'scrollToBottom', 'showLoading', 'hideLoading']) b.context[fn] = () => {};
        let displayed;
        b.context.addMessage = (role, _answer, sources) => { if (role === 'assistant') displayed = sources; };
        b.context.getQueryEmbedding = async () => [1, 0];
        b.context.loadQuestionIndex = async () => Array.from({ length: 8 }, (_, i) => ({
            collection: 'hanuman-chalisa', url: '/chalisa/chaupai-0' + (i + 1) + '/', embedding: [1, 0],
            title: 'Passage ' + i, metadata: { literal_translation: 'Courage in service' }
        }));
        let supplied;
        b.context.getGuidance = async (_query, sources) => {
            supplied = sources;
            return { source_ids: [sources[0].id], reflection: 'A small practical step.', practices: [], uncertainty: '' };
        };
        b.context.rerankGuidanceSources = async () => { throw Error('Reranking was disabled'); };
        await b.context.handleSendQuery();
        assert.equal(supplied.length, limit);
        assert.equal(new Set(supplied.map(v => v.collection)).size, 1);
        assert.equal(displayed.length, 1);
        assert.equal(displayed[0].id, supplied[0].id);
    }
});

test('reranking can select a directly relevant candidate outside the old relative cutoff', async () => {
    const b = browser({}, false, false, { guidance: { developer_diagnostics: true } });
    verifiedFlow(b);
    b.elements.set('queryInput', { value: 'private-question-sentinel' });
    for (const fn of ['updateSendButton', 'addMessage', 'scrollToBottom', 'showLoading', 'hideLoading']) b.context[fn] = () => {};
    b.context.getQueryEmbedding = async () => [1, 0];
    b.context.loadQuestionIndex = async () => [];
    const first = { url: '/bajrang-baan/chaupai-50/', collection: 'bajrang-baan', similarity: 0.41 };
    const later = { url: '/chalisa/chaupai-22/', collection: 'hanuman-chalisa', similarity: 0.268 };
    b.context.retrieveSemanticVerses = () => ({ candidates: [first, later], selected: [first] });
    b.context.rerankGuidanceSources = async (_query, sources) => {
        assert.equal(sources.length, 2);
        return [sources[1]];
    };
    b.context.getGuidance = async (_query, sources) => ({ source_ids: [sources[0].id], reflection: 'A practical reflection.', practices: [], uncertainty: '' });
    await b.context.handleSendQuery();
    const report = b.context.window.hanumanGuidanceDiagnostics;
    assert.equal(report.reranked[0], 'hanuman-chalisa/chaupai-22');
    assert.equal(report.cited[0], 'hanuman-chalisa/chaupai-22');
    assert.equal(report.candidates.length, 2);
    assert.doesNotMatch(JSON.stringify(report), /private-question-sentinel|practical reflection|Published translation/);
});

function followupBrowser(lang = 'en', options = {}) {
    const collections = { 'hanuman-kavacham': { enabled: true, permalink_base: '/hanuman-kavacham/',
        name_en: 'Hanuman Kavacham', name_hi: 'हनुमान कवचम्' } };
    const b = browser({}, false, false, { lang, collections, guidance: { developer_diagnostics: true } });
    const id = 'hanuman-kavacham/shloka-04', calls = [], messages = [], records = [];
    b.elements.set('queryInput', { value: lang === 'hi' ? 'क्यों?' : 'Why?' });
    for (const fn of ['updateSendButton', 'scrollToBottom', 'showLoading', 'hideLoading']) b.context[fn] = () => {};
    b.context.addMessage = (...args) => messages.push(args);
    b.context.detectLanguage = () => lang;
    b.context.getCurrentLanguage = () => lang;
    b.context.getQueryEmbedding = async () => { throw Error('Embedding service unavailable'); };
    b.context.previousTurns = [{ role: 'user', content: 'How can I face fear?' },
        { role: 'assistant', content: JSON.stringify({ source_ids: [id], reflection: 'Earlier reflection, not evidence.',
            practices: ['Pause.', 'Ask a friend.'], uncertainty: '' }) }];
    b.run('conversationHistory = previousTurns');
    b.context.loadQuestionIndex = async () => [];
    b.context.fetch = async (url, fetchOptions) => {
        if (fetchOptions?.body && JSON.parse(fetchOptions.body).type === 'guidance_quota') {
            return Response.json({ quota: { limit: 5, used: 1, remaining: 4, serverNow: Date.now(), resetAt: Date.now() + 86400000 } });
        }
        records.push(url);
        assert.equal(url, `/content/v1/${lang}/verses/${id}.json`);
        if (options.unavailable) return new Response('', { status: 404 });
        return Response.json({ schema_version: '1.0', type: 'verse', id, language: lang,
            collection: 'hanuman-kavacham', canonical_url: 'https://hanumanji.ai/hanuman-kavacham/shloka-04/',
            source: { text: 'अभयं वरदं दोर्भ्यां कलये मारुतात्मजम्', printed_reference: '4' },
            content: { literal_translation: lang === 'hi' ? 'अभय और वर प्रदान करते हैं।' : 'Grants fearlessness and boons.' } });
    };
    b.context.requestGuidanceChat = async turns => {
        calls.push(turns);
        if (turns[0].content.includes('Candidate source passages:')) {
            return JSON.stringify({ source_ids: options.unrelated ? [] : [id] });
        }
        return JSON.stringify({ source_ids: [id], reflection: 'Consider this as encouragement for a small step.',
            practices: [], uncertainty: '' });
    };
    return { ...b, id, calls, messages, records };
}

test('English/Hindi empty standalone follow-ups reverify prior citations before ranking and answering', async () => {
    for (const lang of ['en', 'hi']) {
        const b = followupBrowser(lang);
        await b.context.handleSendQuery();
        assert.equal(b.records.length, 1);
        assert.equal(b.calls.length, 2);
        assert.deepEqual(JSON.parse(b.calls[0][2].content).source_ids, [b.id]);
        assert.match(b.calls[0][0].content, lang === 'hi' ? /अभय और वर प्रदान/ : /Grants fearlessness/);
        assert.equal(b.messages.at(-1)[2][0].id, b.id);
        assert.equal(b.messages.at(-1)[2][0].label, lang === 'hi' ? 'हनुमान कवचम् · श्लोक 4' : 'Hanuman Kavacham · Shloka 4');
        assert.deepEqual(Array.from(b.context.window.hanumanGuidanceDiagnostics.prior_context), [b.id]);
        assert.equal(b.context.window.hanumanGuidanceDiagnostics.candidates.length, 0);
        assert.equal(b.run('conversationHistory.length'), 4);
    }
});

test('prior citations cannot bypass current source verification or force an unrelated answer', async () => {
    for (const unavailable of [false, true]) {
        const b = followupBrowser('en', { unavailable, unrelated: !unavailable });
        b.elements.get('queryInput').value = 'How do I repair my dishwasher pump?';
        const errors = [];
        b.context.showError = text => errors.push(text);
        await b.context.handleSendQuery();
        assert.equal(b.records.length, 1);
        assert.equal(b.calls.length, unavailable ? 0 : 1);
        if (unavailable) assert.match(errors[0], /couldn’t verify/);
        else assert.deepEqual(Array.from(b.messages.at(-1)[1].source_ids), []);
        assert.equal(b.run('conversationHistory.length'), 2);
    }
});

test('prior context is deduplicated and cleared with conversation history', async () => {
    const b = followupBrowser();
    b.context.getQueryEmbedding = async () => [1, 0];
    const duplicate = { collection: 'hanuman-kavacham', url: '/hanuman-kavacham/shloka-04/', similarity: 0.9 };
    b.context.retrieveSemanticVerses = () => ({ candidates: [duplicate], selected: [duplicate] });
    await b.context.handleSendQuery();
    assert.equal(b.records.length, 1);
    const candidateText = b.calls[0][0].content.split('Candidate source passages:\n')[1].trim();
    assert.equal(JSON.parse(candidateText).length, 1);
    b.run('conversationHistory = []');
    assert.equal(b.context.previousGuidanceCandidates().length, 0);
});
