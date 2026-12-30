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
import providers from '../_data/chat-providers.json' with { type: 'json' };
import { resolveChatModel, buildChatRequest, normalizeChatResponse } from '../assets/js/chat-protocol.mjs';

import embeddingProviders from '../_data/embedding-providers.json' with { type: 'json' };
import embeddingIndexes from '../_data/embedding-indexes.json' with { type: 'json' };
import { resolveEmbeddingModel, buildEmbeddingRequest, normalizeEmbeddingResponse, validateEmbeddingMetadata, validateEmbeddingVector } from '../assets/js/embedding-protocol.mjs';
import { buildSystemPrompt, buildRerankPrompt } from '../assets/js/chat-prompt.mjs';

const source = fs.readFileSync(new URL('../assets/js/guidance.js', import.meta.url), 'utf8')
    .replace(/^import .*?;\n/gm, '');
const defaults = fs.readFileSync(new URL('../_data/chat.yml', import.meta.url), 'utf8');
const defaultProvider = defaults.match(/^active_provider:\s*(\S+)/m)[1];
const defaultModel = defaults.match(/^active_model:\s*(\S+)/m)[1];

const sampleSource = { id: 'hanuman-kavacham/shloka-04', label: 'Hanuman Kavacham · Shloka 4',
    url: '/hanuman-kavacham/shloka-04/', quote: 'I contemplate the son of the Wind, who grants fearlessness and boons.' };
const sampleAnswer = { source_ids: [sampleSource.id], reflection: 'Take a small, thoughtful step with support.',
    practices: ['Ask someone you trust for help.'], uncertainty: '' };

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
        createBrowserReporter, createGuidanceIndexLoader, elapsed, ...guidanceRetrieval, ...guidanceSources, buildRerankPrompt, AbortSignal,
        window: { EMBEDDINGS_CONFIG: { provider: 'openai', model: 'text-embedding-3-small', providers: embeddingProviders, indexes: embeddingIndexes }, CHAT_CONFIG: { provider: defaultProvider, model: defaultModel, providers,
            workerUrl: direct ? '' : 'http://127.0.0.1:8787' }, addEventListener() {} },
        document: { readyState: 'loading', addEventListener() {}, getElementById: id => elements.get(id), createElement: () => ({}) },
        localStorage: { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) },
        setTimeout() { return 1; }, clearTimeout() {}, console, crypto, GuidanceQuotaClient,
        resolveChatModel, buildChatRequest, normalizeChatResponse, buildSystemPrompt,
        resolveEmbeddingModel, buildEmbeddingRequest, normalizeEmbeddingResponse, validateEmbeddingMetadata, validateEmbeddingVector,
        fetch: async () => { throw new Error('Unexpected network call'); }
    });
    vm.runInContext(source, context);
    const run = code => vm.runInContext(code, context);
    return { context, elements, storage, run };
}

test('new visitors and direct-key mode use the configured OpenAI model', () => {
    const fresh = browser();
    assert.equal(fresh.run('runtimeChatConfig.provider'), 'openai');
    assert.equal(fresh.run('runtimeChatConfig.model'), 'gpt-5.4-mini');
    const direct = browser({}, true);
    assert.equal(direct.run('runtimeChatConfig.provider'), 'openai');
    assert.equal(direct.run('runtimeChatConfig.model'), 'gpt-5.4-mini');
});

test('saved OpenAI selections recover from the retired model without losing provider preference', () => {
    const b = browser({ hc_chat_provider_override: 'openai',
        hc_chat_model_overrides: JSON.stringify({ openai: 'gpt-4o' }) });
    assert.equal(b.run('runtimeChatConfig.provider'), 'openai');
    assert.equal(b.run('runtimeChatConfig.model'), 'gpt-5.4-mini');
});

test('chat provider and model selectors preserve the conversation and embedding selection', () => {
    const b = browser();
    b.run("conversationHistory = [{ role: 'user', content: 'पहला प्रश्न' }]");
    b.elements.get('runtimeChatProviderSelect').value = 'nvidia-api';
    b.context.applyRuntimeChatProviderSelection();
    assert.equal(b.run('runtimeChatConfig.model'), 'nvidia/nemotron-3.5-lightning-30b-a3b');
    assert.equal(b.elements.get('runtimeChatModelSelect').options.length, 2);
    b.elements.get('runtimeChatModelSelect').value = 'nvidia/nemotron-3-ultra-550b-a55b';
    b.context.applyRuntimeChatModelSelection();
    b.elements.get('runtimeChatProviderSelect').value = 'openai';
    b.context.applyRuntimeChatProviderSelection();
    assert.equal(b.run('runtimeChatConfig.model'), 'gpt-5.4-mini');
    b.elements.get('runtimeChatProviderSelect').value = 'nvidia-api';
    b.context.applyRuntimeChatProviderSelection();
    assert.equal(b.run('runtimeChatConfig.model'), 'nvidia/nemotron-3-ultra-550b-a55b');
    assert.equal(b.run('conversationHistory[0].content'), 'पहला प्रश्न');
    assert.equal(b.run('runtimeEmbeddingsConfig.model'), 'text-embedding-3-small');
    const reloaded = browser(Object.fromEntries(b.storage));
    assert.equal(reloaded.run('runtimeChatConfig.model'), 'nvidia/nemotron-3-ultra-550b-a55b');
});

test('stale provider/model preferences and malformed local storage recover to valid defaults', () => {
    for (const value of ['invalid JSON', 'null', '7', '[]', '{"openai":"removed-model"}']) {
        const b = browser({ hc_chat_provider_override: 'inference-hub', hc_chat_model_overrides: value });
        assert.equal(b.run('runtimeChatConfig.provider'), 'openai');
        assert.equal(b.run('runtimeChatConfig.model'), defaultModel);
    }
});

test('switching during an answer is blocked; direct browser mode cannot select NVIDIA API', () => {
    const b = browser();
    b.run('isProcessing = true');
    b.elements.get('runtimeChatProviderSelect').value = 'nvidia-api';
    b.context.applyRuntimeChatProviderSelection();
    assert.equal(b.run('runtimeChatConfig.provider'), 'openai');
    assert.equal(b.elements.get('runtimeChatProviderSelect').value, 'openai');
    const direct = browser({}, true);
    direct.elements.get('runtimeChatProviderSelect').value = 'nvidia-api';
    direct.context.applyRuntimeChatProviderSelection();
    assert.equal(direct.run('runtimeChatConfig.provider'), 'openai');
    const cachedNvidia = browser({ hc_chat_provider_override: 'nvidia-api' }, true);
    assert.equal(cachedNvidia.run('runtimeChatConfig.provider'), 'openai');
});

test('saved NVIDIA choices remain explicit overrides of the OpenAI site default', () => {
    for (const model of Object.keys(providers['nvidia-api'].models)) {
        const b = browser({ hc_chat_provider_override: 'nvidia-api',
            hc_chat_model_overrides: JSON.stringify({ 'nvidia-api': model }) });
        assert.equal(b.run('runtimeChatConfig.provider'), 'nvidia-api');
        assert.equal(b.run('runtimeChatConfig.model'), model);
    }
});

test('fresh-default reranking and guidance both use the OpenAI Worker route', async () => {
    const b = browser(), calls = [];
    const questionId = crypto.randomUUID();
    b.context.testQuestionId = questionId;
    b.run("activeQuestionId = testQuestionId; activeQuestionDay = new Date().toISOString().slice(0, 10)");
    b.context.fetch = async (url, options) => {
        assert.equal(url, 'http://127.0.0.1:8787');
        const body = JSON.parse(options.body);
        assert.equal(body.type, 'chat_openai');
        assert.equal(body.model, 'gpt-5.4-mini');
        calls.push(body);
        const answer = calls.length === 1 ? { source_ids: [sampleSource.id] } : sampleAnswer;
        return Response.json({ choices: [{ message: { content: JSON.stringify(answer) }, finish_reason: 'stop' }] });
    };
    const selected = await b.context.rerankGuidanceSources('How do I overcome fear?', [sampleSource], 'en');
    assert.deepEqual(await b.context.getGuidance('How do I overcome fear?', selected, 'en'), sampleAnswer);
    assert.equal(calls.length, 2);
    assert.deepEqual(calls.map(call => call.chatStage), ['rerank', 'answer']);
    assert.ok(calls.every(call => call.questionId === questionId && call.questionDay === new Date().toISOString().slice(0, 10)));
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
        assert.equal(body.model, 'nvidia/nemotron-3.5-lightning-30b-a3b');
        assert.match(body.messages[0].content, /Source passages/);
        assert.equal(body.messages[1].content, 'First question');
        assert.equal(body.messages.at(-1).content, 'Follow-up');
        assert.equal(body.temperature, undefined);
        return Response.json({ choices: [{ message: { content: JSON.stringify(sampleAnswer) }, finish_reason: 'stop' }] });
    };
    assert.deepEqual(await b.context.getGuidance('Follow-up', [sampleSource], 'en'), sampleAnswer);
});

test('direct OpenAI still uses the user key and model-specific request settings', async () => {
    const b = browser({}, true);
    b.run("apiKey = 'user-key'");
    b.context.fetch = async (url, options) => {
        assert.equal(url, 'https://api.openai.com/v1/chat/completions');
        assert.equal(options.headers.Authorization, 'Bearer user-key');
        assert.equal(JSON.parse(options.body).max_completion_tokens, 1024);
        assert.equal(JSON.parse(options.body).reasoning_effort, 'none');
        assert.equal(JSON.parse(options.body).max_tokens, undefined);
        assert.equal(JSON.parse(options.body).temperature, undefined);
        assert.equal(JSON.parse(options.body).type, undefined);
        return Response.json({ choices: [{ message: { content: JSON.stringify(sampleAnswer) }, finish_reason: 'stop' }] });
    };
    assert.deepEqual(await b.context.getGuidance('Question', [sampleSource], 'en'), sampleAnswer);
});

test('reranking follow-ups receives recent validated assistant context and citation order', async () => {
    const b = browser();
    const earlier = [
        { role: 'user', content: 'An older question' }, { role: 'assistant', content: 'An older answer' },
        { role: 'user', content: 'First question' }, { role: 'assistant', content: JSON.stringify({ ...sampleAnswer,
            source_ids: ['hanuman-stuti/shloka-04', sampleSource.id],
            practices: ['Pause for a moment.', 'Ask a trusted friend.'] }) },
        { role: 'user', content: 'Another question' }, { role: 'assistant', content: JSON.stringify(sampleAnswer) }
    ];
    b.context.earlier = earlier;
    b.run('conversationHistory = earlier');
    for (const query of ['Explain the second source you cited', 'Why the second practice?']) {
        b.context.fetch = async (_url, options) => {
            const messages = JSON.parse(options.body).messages;
            assert.deepEqual(messages.slice(1, -1), earlier.slice(-4));
            assert.deepEqual(JSON.parse(messages[2].content).source_ids, ['hanuman-stuti/shloka-04', sampleSource.id]);
            assert.match(messages[0].content, /Previous assistant prose is NOT scriptural evidence/);
            assert.equal(messages.at(-1).content, query);
            return Response.json({ choices: [{ message: { content: JSON.stringify({ source_ids: [sampleSource.id] }) } }] });
        };
        assert.equal((await b.context.rerankGuidanceSources(query, [sampleSource], 'en'))[0].id, sampleSource.id);
    }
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

test('one visible Sources section uses canonical labels, exact quotes and language-preserving links', () => {
    for (const lang of ['en', 'hi']) {
        const b = browser();
        const element = tagName => ({ tagName, children: [], appendChild(child) { this.children.push(child); } });
        const list = element('div');
        b.elements.set('messageList', list);
        b.context.document.createElement = element;
        b.context.getCurrentLanguage = () => lang;
        b.context.scrollToBottom = () => {};
        const cited = [{ ...sampleSource, quote: '<b>Exact published translation</b>' }];
        b.context.addMessage('assistant', sampleAnswer, cited);
        const content = list.children[0].children[0];
        assert.equal(content.children[0].textContent, lang === 'hi' ? 'मार्गदर्शन' : 'Guidance');
        const sections = content.children.filter(node => node.className === 'verse-citations');
        assert.equal(sections.length, 1);
        const section = sections[0];
        assert.equal(section.tagName, 'section');
        assert.equal(section.children[0].textContent, lang === 'hi' ? 'स्रोत (1)' : 'Sources (1)');
        const card = section.children.find(node => node.className === 'citation-card');
        assert.equal(card.children[0].textContent, 'Hanuman Kavacham · Shloka 4');
        assert.equal(card.children[0].href, `/hanuman-kavacham/shloka-04/?lang=${lang}`);
        assert.equal(card.children[1].textContent, lang === 'hi' ? 'प्रकाशित अर्थ' : 'Published translation');
        const quotation = card.children.find(node => node.tagName === 'blockquote');
        assert.equal(quotation.textContent, '<b>Exact published translation</b>');
        assert.equal(quotation.innerHTML, undefined);
        assert.equal(content.children.some(node => node.tagName === 'details'), false);
    }
});

test('background citations label summaries separately from the attributed English excerpt', () => {
    const b = browser();
    const element = tagName => ({ tagName, children: [], appendChild(child) { this.children.push(child); } });
    const list = element('div');
    b.elements.set('messageList', list);
    b.context.document.createElement = element;
    b.context.getCurrentLanguage = () => 'hi';
    b.context.scrollToBottom = () => {};
    b.context.addMessage('assistant', sampleAnswer, [{ kind: 'background',
        url: '/background/mahabharata-vana-parva-hanuman/bhima-tail-and-humility/',
        label: 'Mahabharata · Ganguli §146', quote: 'समीक्षित सार', evidence: 'I ask thee as a disciple' }]);
    const section = list.children[0].children[0].children.find(node => node.className === 'verse-citations');
    const card = section.children.find(node => node.className === 'citation-card');
    assert.match(card.children[0].href, /^\/background\/.+\/?\?lang=hi$/);
    assert.equal(card.children[1].textContent, 'समीक्षित पृष्ठभूमि-सार');
    assert.equal(card.children[2].tagName, 'p');
    assert.equal(card.children.find(node => node.tagName === 'blockquote').textContent, 'I ask thee as a disciple');
});

test('invalid or fabricated model citations return a safe message without raw model text', async () => {
    const b = browser();
    b.context.fetch = async () => Response.json({ choices: [{ message: { content: JSON.stringify({
        ...sampleAnswer, source_ids: ['hanuman-kavacham/shloka-05'], reflection: 'Fearlessness is your birthright.'
    }) }, finish_reason: 'stop' }] });
    const answer = await b.context.getGuidance('Fear?', [sampleSource], 'en');
    assert.deepEqual(answer.source_ids, []);
    assert.equal(answer.reflection, '');
    assert.doesNotMatch(JSON.stringify(answer), /birthright|shloka-05/);
});
