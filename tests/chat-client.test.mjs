import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import providers from '../_data/chat-providers.json' with { type: 'json' };
import { resolveChatModel, buildChatRequest, normalizeChatResponse } from '../assets/js/chat-protocol.mjs';

const source = fs.readFileSync(new URL('../assets/js/guidance.js', import.meta.url), 'utf8')
    .replace(/^import .*?;\n/, '');

function browser(saved = {}, direct = false) {
    const storage = new Map(Object.entries(saved));
    const elements = new Map();
    for (const id of ['runtimeChatProviderSelect', 'runtimeChatModelSelect', 'runtimeChatProviderLabel',
        'runtimeChatModelLabel', 'runtimeConfigStatus']) elements.set(id, {
        value: '', style: {}, textContent: '', options: [],
        replaceChildren() { this.options = []; },
        appendChild(option) { this.options.push(option); }
    });
    const context = vm.createContext({
        window: { CHAT_CONFIG: { provider: 'openai', model: 'gpt-4o', providers,
            workerUrl: direct ? '' : 'http://127.0.0.1:8787' }, addEventListener() {} },
        document: { readyState: 'loading', addEventListener() {}, getElementById: id => elements.get(id), createElement: () => ({}) },
        localStorage: { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) },
        setTimeout() { return 1; }, clearTimeout() {}, console,
        resolveChatModel, buildChatRequest, normalizeChatResponse,
        fetch: async () => { throw new Error('Unexpected network call'); }
    });
    vm.runInContext(source, context);
    const run = code => vm.runInContext(code, context);
    return { context, elements, storage, run };
}

test('provider/model selectors are independent, remembered per provider, and do not reset history or embeddings', () => {
    const b = browser();
    b.run("conversationHistory = [{ role: 'user', content: 'पहला प्रश्न' }]; embeddingsData = { marker: true };");
    b.elements.get('runtimeChatProviderSelect').value = 'nvidia-api';
    b.context.applyRuntimeChatProviderSelection();
    assert.equal(b.run('runtimeChatConfig.model'), 'nvidia/nemotron-3-ultra-550b-a55b');
    assert.equal(b.elements.get('runtimeChatModelSelect').options.length, 1);
    b.elements.get('runtimeChatModelSelect').value = 'nvidia/nemotron-3-ultra-550b-a55b';
    b.context.applyRuntimeChatModelSelection();
    b.elements.get('runtimeChatProviderSelect').value = 'openai';
    b.context.applyRuntimeChatProviderSelection();
    assert.equal(b.run('runtimeChatConfig.model'), 'gpt-4o');
    b.elements.get('runtimeChatProviderSelect').value = 'nvidia-api';
    b.context.applyRuntimeChatProviderSelection();
    assert.equal(b.run('runtimeChatConfig.model'), 'nvidia/nemotron-3-ultra-550b-a55b');
    assert.equal(b.run('conversationHistory[0].content'), 'पहला प्रश्न');
    assert.equal(b.run('embeddingsData.marker'), true);
    const reloaded = browser(Object.fromEntries(b.storage));
    assert.equal(reloaded.run('runtimeChatConfig.model'), 'nvidia/nemotron-3-ultra-550b-a55b');
});

test('stale provider/model preferences and malformed local storage recover to valid defaults', () => {
    for (const value of ['invalid JSON', 'null', '7', '[]', '{"openai":"removed-model"}']) {
        const b = browser({ hc_chat_provider_override: 'inference-hub', hc_chat_model_overrides: value });
        assert.equal(b.run('runtimeChatConfig.provider'), 'openai');
        assert.equal(b.run('runtimeChatConfig.model'), 'gpt-4o');
    }
});

test('switching during an answer is blocked; direct browser mode cannot select NVIDIA API', () => {
    const b = browser();
    b.run('isProcessing = true');
    b.elements.get('runtimeChatProviderSelect').value = 'nvidia-api';
    b.context.applyRuntimeChatProviderSelection();
    assert.equal(b.run('runtimeChatConfig.provider'), 'openai');
    const direct = browser({}, true);
    direct.elements.get('runtimeChatProviderSelect').value = 'nvidia-api';
    direct.context.applyRuntimeChatProviderSelection();
    assert.equal(direct.run('runtimeChatConfig.provider'), 'openai');
    const cachedNvidia = browser({ hc_chat_provider_override: 'nvidia-api' }, true);
    assert.equal(cachedNvidia.run('runtimeChatConfig.provider'), 'openai');
});

test('browser sends RAG context and follow-up history to the selected Worker route', async () => {
    const b = browser();
    b.elements.get('runtimeChatProviderSelect').value = 'nvidia-api';
    b.context.applyRuntimeChatProviderSelection();
    b.run("conversationHistory = [{ role: 'user', content: 'First question' }, { role: 'assistant', content: 'Previous answer' }]");
    b.context.fetch = async (url, options) => {
        assert.equal(url, 'http://127.0.0.1:8787');
        const body = JSON.parse(options.body);
        assert.equal(body.type, 'chat_nvidia-api');
        assert.equal(body.model, 'nvidia/nemotron-3-ultra-550b-a55b');
        assert.match(body.messages[0].content, /Relevant Verses/);
        assert.equal(body.messages[1].content, 'First question');
        assert.equal(body.messages.at(-1).content, 'Follow-up');
        assert.equal(body.temperature, undefined);
        return Response.json({ choices: [{ message: { content: 'Guidance with citations' }, finish_reason: 'stop' }] });
    };
    assert.equal(await b.context.getGuidance('Follow-up', [], 'en'), 'Guidance with citations');
});

test('direct OpenAI still uses the user key and model-specific request settings', async () => {
    const b = browser({}, true);
    b.run("apiKey = 'user-key'");
    b.context.fetch = async (url, options) => {
        assert.equal(url, 'https://api.openai.com/v1/chat/completions');
        assert.equal(options.headers.Authorization, 'Bearer user-key');
        assert.equal(JSON.parse(options.body).max_tokens, 300);
        assert.equal(JSON.parse(options.body).type, undefined);
        return Response.json({ choices: [{ message: { content: 'Answer' }, finish_reason: 'stop' }] });
    };
    assert.equal(await b.context.getGuidance('Question', [], 'en'), 'Answer');
});

test('NVIDIA API throttling preserves structured errors and displays neutral English/Hindi guidance', async () => {
    const b = browser();
    b.elements.get('runtimeChatProviderSelect').value = 'nvidia-api';
    b.context.applyRuntimeChatProviderSelection();
    b.context.fetch = async () => Response.json({ error: {
        type: 'rate_limit_error',
        message: 'The chat provider is busy or its quota is exhausted. Please try again later.'
    } }, { status: 429 });
    await assert.rejects(b.context.getGuidance('Question', [], 'en'), error => {
        assert.equal(error.status, 429);
        assert.equal(error.type, 'rate_limit_error');
        for (const lang of ['en', 'hi']) {
            const message = b.context.getChatRateLimitMessage(error, lang);
            assert.ok(message);
            assert.doesNotMatch(message, /OpenAI|billing|credits/i);
        }
        assert.match(b.context.getChatRateLimitMessage(error, 'en'), /try again later/i);
        assert.match(b.context.getChatRateLimitMessage(error, 'hi'), /पुनः प्रयास/);
        return true;
    });
    assert.ok(b.context.getChatRateLimitMessage({ status: 429 }, 'en'));
    assert.equal(b.context.getChatRateLimitMessage({ status: 502, type: 'provider_auth_error' }, 'en'), null);
});
