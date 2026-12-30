import { normalizeRetrievalConfig, retrieveSemanticVerses, retrieveKeywordVerses } from './guidance-retrieval.mjs';
import { createBrowserReporter } from './operational-client.mjs';
import { elapsed } from './operational-events.mjs';
import { resolveEmbeddingModel, buildEmbeddingRequest, normalizeEmbeddingResponse, validateEmbeddingMetadata, validateEmbeddingVector } from './embedding-protocol.mjs';
import { buildSystemPrompt, buildRerankPrompt } from './chat-prompt.mjs';
import { sourceIdentity, candidateFromSourceId, loadVerifiedSources, parseSourceSelection, parseGroundedAnswer, unavailableAnswer } from './guidance-sources.mjs';
import { mergeBackgroundIndex } from './background-index.mjs';
import { resolveChatModel, buildChatRequest, normalizeChatResponse } from './chat-protocol.mjs';
import { GuidanceQuotaClient } from './guidance-quota.mjs';
import { initLimitRequestForm } from './guidance-request.mjs';

/**
 * Hanuman Chalisa Spiritual Guidance - RAG System
 *
 * This script implements a client-side RAG (Retrieval Augmented Generation) pipeline:
 * 1. Loads pre-generated embeddings across enabled collections
 * 2. Uses provider-aware query embeddings (OpenAI/Bedrock/Hugging Face) + configured chat
 * 3. Detects query language (English/Hindi)
 * 4. Performs semantic search using cosine similarity
 * 5. Sends relevant verses + query to the selected chat model
 * 6. Displays AI response with verse citations
 */

// Global state
let embeddingsData = null;
let apiKey = null;
let conversationHistory = [];
let isProcessing = false;
const sourceRecordCache = new Map();
let guidanceQuota = null;
let activeQuestionId = null;
let activeQuestionDay = null;
let limitRequestForm = null;

function quotaClient() {
    if (!guidanceQuota) guidanceQuota = new GuidanceQuotaClient({ url: WORKER_URL, storage: localStorage,
        crypto: globalThis.crypto, fetch: (...args) => fetch(...args), onChange: renderGuidanceQuota });
    return guidanceQuota;
}

function renderGuidanceQuota() {
    const status = document.getElementById('guidanceQuotaStatus');
    const timer = document.getElementById('guidanceQuotaTimer');
    if (status && guidanceQuota) {
        const lang = getCurrentLanguage();
        const exhausted = !guidanceQuota.unavailable && guidanceQuota.quota?.remaining === 0 &&
            guidanceQuota.quota.resetAt > guidanceQuota.serverNow;
        const text = exhausted ? (lang === 'hi' ? 'आज की सीमा पूरी हो गई।' : 'Daily limit reached.') : guidanceQuota.message(lang);
        // Announce state changes, without announcing the timer every second.
        if (status.textContent !== text) status.textContent = text;
        if (timer) timer.textContent = exhausted ? guidanceQuota.message(lang).replace(text, '').trim() : '';
    }
    limitRequestForm?.update();
    updateSendButton(!isProcessing);
}

function initGuidanceQuota() {
    if (!WORKER_URL) return;
    document.getElementById('guidanceQuota').hidden = false;
    const client = quotaClient();
    limitRequestForm = initLimitRequestForm({ workerUrl: WORKER_URL, client, language: getCurrentLanguage });
    void client.refresh();
    setInterval(() => { if (!document.hidden && !isProcessing) client.tick(); }, 1000);
    document.getElementById('guidanceQuotaRefresh').addEventListener('click', () => void client.refresh());
    window.addEventListener('focus', () => void client.refresh());
    document.addEventListener('visibilitychange', () => { if (!document.hidden) void client.refresh(); });
    window.addEventListener('storage', event => {
        if (event.key === 'guidance-browser-id') { client.quota = null; void client.refresh(); }
        if (event.key === 'guidance-quota-updated') void client.refresh();
    });
}

function readGuidanceQuota(response) {
    quotaClient().readResponse(response);
    try { localStorage.setItem('guidance-quota-updated', globalThis.crypto.randomUUID()); } catch { /* Status polling still works. */ }
}

// Configuration
const BASE_URL = ''; // Custom domain (hanumanji.ai) - no baseurl needed
const GUIDANCE_CONFIG = normalizeRetrievalConfig(window.GUIDANCE_CONFIG);
const GUIDANCE_COLLECTIONS = window.GUIDANCE_COLLECTIONS || {};
const EMBEDDINGS_CONFIG = (typeof window !== 'undefined' && window.EMBEDDINGS_CONFIG)
    ? window.EMBEDDINGS_CONFIG
    : {};
const CHAT_CONFIG = (typeof window !== 'undefined' && window.CHAT_CONFIG)
    ? window.CHAT_CONFIG
    : {};
const HF_API_TOKEN_STORAGE_KEY = 'hc_hf_token';
const EMBEDDINGS_OVERRIDE_STORAGE_KEY = 'hc_embeddings_provider_override';
const EMBEDDINGS_MODEL_STORAGE_KEY = 'hc_embeddings_model_overrides';
let isLoadingEmbeddings = false;
const CHAT_OVERRIDE_STORAGE_KEY = 'hc_chat_provider_override';
const CHAT_MODEL_STORAGE_KEY = 'hc_chat_model_overrides';
const PROVIDER_CONFIG_MAP = EMBEDDINGS_CONFIG.providers || {};
const CHAT_PROVIDER_CONFIG_MAP = CHAT_CONFIG.providers || {};
// Jekyll injects this from _config.yml; _config.dev.yml points to the local Worker.
// An empty value selects user-provided OpenAI key mode.
const WORKER_URL = CHAT_CONFIG.workerUrl || '';
const reportOperationalEvent = createBrowserReporter({
    enabled: window.OPERATIONAL_TELEMETRY?.enabled === true,
    workerUrl: WORKER_URL, providers: PROVIDER_CONFIG_MAP,
    send: (url, options) => fetch(url, options)
});

let embeddingProviderRecovery = null;
let runtimeEmbeddingsConfig = resolveRuntimeEmbeddingsConfig();
let runtimeChatConfig = resolveRuntimeChatConfig();

function savedEmbeddingModels() {
    try {
        const models = JSON.parse(localStorage.getItem(EMBEDDINGS_MODEL_STORAGE_KEY));
        return models && typeof models === 'object' && !Array.isArray(models) ? models : {};
    } catch { return {}; }
}

// Selection readiness is independent of the registered adapter and credentials.
function isEmbeddingProviderSelectable(provider) {
    return Object.hasOwn(PROVIDER_CONFIG_MAP, provider)
        && PROVIDER_CONFIG_MAP[provider].availability?.selectable !== false;
}

function assertEmbeddingProviderSelectable(provider) {
    if (!Object.hasOwn(PROVIDER_CONFIG_MAP, provider)) throw new Error('Unsupported embeddings provider');
    if (isEmbeddingProviderSelectable(provider)) return;
    const config = PROVIDER_CONFIG_MAP[provider];
    const lang = getCurrentLanguage() === 'hi' ? 'hi' : 'en';
    const label = config.availability?.label?.[lang] || config.availability?.label?.en || 'Unavailable';
    const reason = config.availability?.reason?.[lang] || config.availability?.reason?.en || '';
    throw new Error(`${config.name}: ${label}. ${reason}`.trim());
}

function resolveRuntimeEmbeddingsConfig() {
    const saved = localStorage.getItem(EMBEDDINGS_OVERRIDE_STORAGE_KEY);
    const preferred = Object.hasOwn(PROVIDER_CONFIG_MAP, saved) ? saved : EMBEDDINGS_CONFIG.provider;
    const fallback = isEmbeddingProviderSelectable(EMBEDDINGS_CONFIG.provider)
        ? EMBEDDINGS_CONFIG.provider
        : Object.keys(PROVIDER_CONFIG_MAP).find(isEmbeddingProviderSelectable);
    const provider = isEmbeddingProviderSelectable(preferred) ? preferred : fallback;
    if (!provider) throw new Error('No selectable embeddings provider is configured');
    if (Object.hasOwn(PROVIDER_CONFIG_MAP, preferred) && !isEmbeddingProviderSelectable(preferred)) {
        embeddingProviderRecovery = preferred;
        // Recovery must still work when storage is read-only or full.
        try { localStorage.setItem(EMBEDDINGS_OVERRIDE_STORAGE_KEY, provider); } catch { /* Keep the runtime fallback. */ }
    }
    const model = preferredEmbeddingModel(provider);
    return resolveEmbeddingModel(PROVIDER_CONFIG_MAP, EMBEDDINGS_CONFIG.indexes, provider, model);
}

function populateEmbeddingProviders() {
    const select = document.getElementById('runtimeProviderSelect');
    if (!select) return;
    const lang = getCurrentLanguage() === 'hi' ? 'hi' : 'en';
    select.replaceChildren();
    Object.entries(PROVIDER_CONFIG_MAP).forEach(([id, config]) => {
        const option = document.createElement('option');
        option.value = id;
        option.disabled = !isEmbeddingProviderSelectable(id);
        const label = config.availability?.label?.[lang] || config.availability?.label?.en || 'Unavailable';
        option.textContent = config.name + (option.disabled ? ` — ${label}` : '');
        select.appendChild(option);
    });
    select.value = runtimeEmbeddingsConfig.provider;
}

function updateEmbeddingRecoveryNotice() {
    const notice = document.getElementById('embeddingProviderRecovery');
    if (!notice) return;
    notice.hidden = !embeddingProviderRecovery;
    if (!embeddingProviderRecovery) return;
    const previous = PROVIDER_CONFIG_MAP[embeddingProviderRecovery];
    const current = runtimeEmbeddingsConfig.providerConfig;
    const en = document.getElementById('embeddingProviderRecoveryEn');
    const hi = document.getElementById('embeddingProviderRecoveryHi');
    if (en) en.textContent = `${previous.name} is unavailable. Using ${current.name} for embeddings. ${previous.availability?.reason?.en || ''}`.trim();
    if (hi) hi.textContent = `${previous.name} अभी उपलब्ध नहीं है। एम्बेडिंग के लिए ${current.name} का उपयोग किया जा रहा है। ${previous.availability?.reason?.hi || ''}`.trim();
}

function preferredEmbeddingModel(provider) {
    const config = Object.hasOwn(PROVIDER_CONFIG_MAP, provider) ? PROVIDER_CONFIG_MAP[provider] : null;
    if (!config) throw new Error('Unsupported embeddings provider');
    const configured = provider === EMBEDDINGS_CONFIG.provider ? EMBEDDINGS_CONFIG.model : null;
    return [savedEmbeddingModels()[provider], configured, config.default_model]
        .find(id => typeof id === 'string' && Object.hasOwn(config.models, id));
}

function populateEmbeddingModels() {
    const select = document.getElementById('runtimeEmbeddingModelSelect');
    if (!select) return;
    select.replaceChildren();
    Object.entries(runtimeEmbeddingsConfig.providerConfig.models).forEach(([id, profile]) => {
        const option = document.createElement('option');
        option.value = id;
        option.textContent = profile.name;
        select.appendChild(option);
    });
    select.value = runtimeEmbeddingsConfig.model;
}

function updateRuntimeBadge() {
    const providerEl = document.getElementById('runtimeProviderLabel');
    const modelEl = document.getElementById('runtimeModelLabel');
    if (providerEl) providerEl.textContent = runtimeEmbeddingsConfig.providerConfig.name;
    if (modelEl) modelEl.textContent = runtimeEmbeddingsConfig.model;
}

function getChatRateLimitMessage(error, lang) {
    if (error.type === 'daily_quota_exceeded') return quotaClient().message(lang);
    if (error.type === 'burst_rate_limit_exceeded') return lang === 'hi'
        ? 'बहुत जल्दी कई अनुरोध भेजे गए। कृपया एक मिनट बाद फिर प्रयास करें।'
        : 'Too many requests in a short time. Please wait a minute and try again.';
    if (error.type === 'duplicate_question') return lang === 'hi'
        ? 'यह प्रश्न पहले ही भेजा जा चुका है। फिर प्रयास करने के लिए नया प्रश्न भेजें।'
        : 'This question was already submitted. Send a new question to retry.';
    if (error.type !== 'rate_limit_error' && error.status !== 429) return null;
    return lang === 'hi'
        ? 'सेवा अभी व्यस्त है या उसकी उपयोग सीमा पूरी हो गई है। कृपया थोड़ी देर बाद पुनः प्रयास करें।'
        : 'The service is busy or its usage limit has been reached. Please try again later.';
}

function updateRuntimeChatBadge() {
    const providerEl = document.getElementById('runtimeChatProviderLabel');
    const modelEl = document.getElementById('runtimeChatModelLabel');
    if (providerEl) providerEl.textContent = runtimeChatConfig.providerConfig.name || runtimeChatConfig.provider;
    if (modelEl) {
        modelEl.textContent = runtimeChatConfig.profile.name || runtimeChatConfig.model;
        modelEl.title = runtimeChatConfig.model;
    }
}

function savedChatModels() {
    try {
        const models = JSON.parse(localStorage.getItem(CHAT_MODEL_STORAGE_KEY));
        return models && typeof models === 'object' && !Array.isArray(models) ? models : {};
    }
    catch { return {}; }
}

function resolveRuntimeChatConfig() {
    const savedProvider = localStorage.getItem(CHAT_OVERRIDE_STORAGE_KEY);
    const preferredProvider = Object.hasOwn(CHAT_PROVIDER_CONFIG_MAP, savedProvider) ? savedProvider : CHAT_CONFIG.provider;
    const provider = WORKER_URL ? preferredProvider : 'openai';
    const providerConfig = CHAT_PROVIDER_CONFIG_MAP[provider];
    const savedModel = savedChatModels()[provider];
    const configuredModel = provider === CHAT_CONFIG.provider ? CHAT_CONFIG.model : null;
    const model = [savedModel, configuredModel, providerConfig.default_model]
        .find(id => Object.hasOwn(providerConfig.models, id));
    return resolveChatModel(CHAT_PROVIDER_CONFIG_MAP, provider, model);
}

function populateChatModels() {
    const select = document.getElementById('runtimeChatModelSelect');
    if (!select) return;
    select.replaceChildren();
    Object.entries(runtimeChatConfig.providerConfig.models).forEach(([id, profile]) => {
        const option = document.createElement('option');
        option.value = id;
        option.textContent = profile.name;
        select.appendChild(option);
    });
    select.value = runtimeChatConfig.model;
}

function showRuntimeConfigStatus(message, isError = false) {
    const statusEl = document.getElementById('runtimeConfigStatus');
    if (!statusEl) return;
    statusEl.textContent = message;
    statusEl.style.color = isError ? '#b42318' : '#666';
    if (statusEl._clearTimer) {
        clearTimeout(statusEl._clearTimer);
    }
    statusEl._clearTimer = setTimeout(() => {
        statusEl.textContent = '';
    }, isError ? 6000 : 2500);
}

function initRuntimeConfigPanel() {
    populateEmbeddingProviders();
    updateEmbeddingRecoveryNotice();

    const chatSelectEl = document.getElementById('runtimeChatProviderSelect');
    if (chatSelectEl) {
        chatSelectEl.value = runtimeChatConfig.provider;
    }
    populateEmbeddingModels();
    populateChatModels();
    updateRuntimeBadge();
    updateRuntimeChatBadge();
}

async function applyRuntimeProviderSelection() { return applyEmbeddingSelection(false); }
async function applyRuntimeEmbeddingModelSelection() { return applyEmbeddingSelection(true); }

async function applyEmbeddingSelection(modelChanged) {
    const providerSelect = document.getElementById('runtimeProviderSelect');
    const modelSelect = document.getElementById('runtimeEmbeddingModelSelect');
    if (!providerSelect || !modelSelect) return;
    if (isProcessing || isLoadingEmbeddings) {
        providerSelect.value = runtimeEmbeddingsConfig.provider;
        modelSelect.value = runtimeEmbeddingsConfig.model;
        showRuntimeConfigStatus('Wait for loading or the current answer before switching embeddings.', true);
        return;
    }
    try {
        const provider = modelChanged ? runtimeEmbeddingsConfig.provider : providerSelect.value;
        assertEmbeddingProviderSelectable(provider);
        const next = modelChanged
            ? resolveEmbeddingModel(PROVIDER_CONFIG_MAP, EMBEDDINGS_CONFIG.indexes, provider, modelSelect.value)
            : resolveEmbeddingModel(PROVIDER_CONFIG_MAP, EMBEDDINGS_CONFIG.indexes, provider,
                preferredEmbeddingModel(provider));
        const models = savedEmbeddingModels();
        models[next.provider] = next.model;
        localStorage.setItem(EMBEDDINGS_OVERRIDE_STORAGE_KEY, next.provider);
        localStorage.setItem(EMBEDDINGS_MODEL_STORAGE_KEY, JSON.stringify(models));
        runtimeEmbeddingsConfig = next;
        embeddingProviderRecovery = null;
        updateEmbeddingRecoveryNotice();
        populateEmbeddingModels();
        updateRuntimeBadge();
        await loadEmbeddings();
    } catch (error) {
        providerSelect.value = runtimeEmbeddingsConfig.provider;
        modelSelect.value = runtimeEmbeddingsConfig.model;
        showRuntimeConfigStatus(error.message, true);
    }
}

function applyRuntimeChatProviderSelection() {
    const select = document.getElementById('runtimeChatProviderSelect');
    if (!select) return;
    if (isProcessing) {
        select.value = runtimeChatConfig.provider;
        showRuntimeConfigStatus('Wait for the current answer before switching models.', true);
        return;
    }
    if (!Object.hasOwn(CHAT_PROVIDER_CONFIG_MAP, select.value)) return;
    if (!WORKER_URL && select.value !== 'openai') {
        select.value = runtimeChatConfig.provider;
        showRuntimeConfigStatus('NVIDIA API Catalog requires the configured Worker.', true);
        return;
    }
    localStorage.setItem(CHAT_OVERRIDE_STORAGE_KEY, select.value);
    runtimeChatConfig = resolveRuntimeChatConfig();
    populateChatModels();
    updateRuntimeChatBadge();
    showRuntimeConfigStatus('Chat provider updated');
}

function applyRuntimeChatModelSelection() {
    const select = document.getElementById('runtimeChatModelSelect');
    if (!select) return;
    if (isProcessing) {
        select.value = runtimeChatConfig.model;
        showRuntimeConfigStatus('Wait for the current answer before switching models.', true);
        return;
    }
    try {
        const next = resolveChatModel(CHAT_PROVIDER_CONFIG_MAP, runtimeChatConfig.provider, select.value);
        const models = savedChatModels();
        models[next.provider] = next.model;
        localStorage.setItem(CHAT_MODEL_STORAGE_KEY, JSON.stringify(models));
        runtimeChatConfig = next;
        updateRuntimeChatBadge();
        showRuntimeConfigStatus('Chat model updated');
    } catch (error) { showRuntimeConfigStatus(error.message, true); }
}

/**
 * Initialize the guidance system on page load
 */
function initGuidanceSystem() {
    console.log('Initializing guidance system...');

    // Check if using Cloudflare Worker mode
    if (WORKER_URL) {
        console.log('Using Cloudflare Worker mode - API key not required');
        // Hide API key section when using worker
        const apiKeySection = document.getElementById('apiKeySection');
        if (apiKeySection) {
            apiKeySection.style.display = 'none';
        }
    } else {
        console.log('Using user-provided API key mode');
        // Initialize API key from localStorage
        initApiKey();
    }

    // Load embeddings
    loadEmbeddings();

    // Set up event listeners
    setupEventListeners();
    initGuidanceQuota();
    initRuntimeConfigPanel();

    // Update placeholders based on language
    updatePlaceholders();

    // Focus on query input
    setTimeout(() => {
        if (!WORKER_URL && !apiKey) {
            document.getElementById('apiKeyInput')?.focus();
        } else {
            document.getElementById('queryInput')?.focus();
        }
    }, 100);
}

/**
 * Infer collection key from URL path for backward compatibility.
 */
function inferCollectionFromUrl(url = '') {
    const segment = url.replace(/^\/+/, '').split('/')[0];
    const mapping = {
        'chalisa': 'hanuman-chalisa',
        'sundar-kaand': 'sundar-kaand',
        'sankat-mochan-hanumanashtak': 'sankat-mochan-hanumanashtak',
        'bajrang-baan': 'bajrang-baan'
    };
    return mapping[segment] || null;
}

/**
 * Normalize verse records so collection metadata is always available.
 */
function normalizeVerse(verse, fallbackCollection = null) {
    return {
        ...verse,
        collection: verse.collection || fallbackCollection || inferCollectionFromUrl(verse.url)
    };
}

/**
 * Merge a single embeddings payload into aggregated structure.
 */
function mergeEmbeddingsPayload(target, payload, fallbackCollection = null) {
    if (!payload?.verses) return;
    ['en', 'hi'].forEach(lang => {
        const verses = payload.verses[lang] || [];
        verses.forEach(verse => {
            target.verses[lang].push(normalizeVerse(verse, fallbackCollection));
        });
    });
}

/**
 * Build absolute fetch path from configured index path.
 */
function resolveAssetPath(path) {
    if (!path) throw new Error('Missing embeddings asset path');
    if (path.startsWith('http://') || path.startsWith('https://')) return path;
    return `${BASE_URL}${path}`;
}

/**
 * Load embeddings from per-collection manifest and files.
 */
async function loadEmbeddingsFromManifest(indexPath, selection = runtimeEmbeddingsConfig) {
    const manifestUrl = resolveAssetPath(indexPath);
    const manifestResponse = await fetch(manifestUrl);
    if (!manifestResponse.ok) {
        throw new Error(`Manifest HTTP ${manifestResponse.status}`);
    }

    const manifest = await manifestResponse.json();
    validateEmbeddingMetadata(selection, manifest);
    const files = Array.isArray(manifest?.files) ? manifest.files : [];
    const collections = Array.isArray(manifest?.collections) ? manifest.collections : [];
    if (files.length === 0 && collections.length === 0) {
        throw new Error('Embeddings manifest has no files');
    }

    const manifestBasePath = manifestUrl.substring(0, manifestUrl.lastIndexOf('/') + 1);
    const entries = files.length > 0
        ? files
        : collections.map(entry => ({
            collection: entry.collection,
            provider: entry.provider,
            model: entry.model,
            dimensions: entry.dimensions,
            path: entry.path?.startsWith('/')
                ? entry.path
                : `${manifestBasePath}${entry.path || ''}`
        }));

    const payloads = await Promise.all(entries.map(async (entry) => {
        const response = await fetch(resolveAssetPath(entry.path));
        if (!response.ok) {
            throw new Error(`Embeddings file HTTP ${response.status}: ${entry.path}`);
        }
        const data = await response.json();
        validateEmbeddingMetadata(selection, entry);
        validateEmbeddingMetadata(selection, data, true);
        for (const verses of Object.values(data.verses || {})) {
            for (const verse of verses) validateEmbeddingVector(verse.embedding, selection.profile.dimensions);
        }
        return { entry, data };
    }));

    const merged = {
        model: payloads[0].data.model,
        dimensions: payloads[0].data.dimensions,
        provider: payloads[0].data.provider,
        generated_at: payloads[0].data.generated_at,
        verses: { en: [], hi: [] }
    };

    payloads.forEach(({ entry, data }) => {
        mergeEmbeddingsPayload(merged, data, entry.collection || data.collection || null);
    });
    validateEmbeddingMetadata(selection, merged, true);

    return merged;
}

/**
 * Load embeddings data from per-collection manifest/files.
 */
async function loadEmbeddings() {
    const started = Date.now();
    const selection = runtimeEmbeddingsConfig;
    let outcome = 'failure';
    isLoadingEmbeddings = true;
    embeddingsData = null;
    showRuntimeConfigStatus('Loading embeddings...');
    try {
        assertEmbeddingProviderSelectable(runtimeEmbeddingsConfig.provider);
        embeddingsData = await loadEmbeddingsFromManifest(selection.indexPath, selection);
        for (const path of window.GUIDANCE_BACKGROUND_INDEXES || []) {
            const response = await fetch(resolveAssetPath(path));
            if (!response.ok) throw Error('Background index unavailable');
            mergeBackgroundIndex(embeddingsData, await response.json(), selection, GUIDANCE_COLLECTIONS);
        }
        outcome = 'success';
        console.log(`Loaded per-collection embeddings: ${embeddingsData.verses.en.length} English + ${embeddingsData.verses.hi.length} Hindi verses`);
        showRuntimeConfigStatus('Embeddings loaded');
    } catch (error) {
        console.error('Verse index loading failed.');
        embeddingsData = null;
        showRuntimeConfigStatus('Failed to load embeddings', true);
        showError('Failed to load verse embeddings. Please refresh the page.');
    } finally {
        reportOperationalEvent({ event: 'index_load', provider: selection.provider, model: selection.model,
            duration_ms: elapsed(started), outcome, mode: WORKER_URL ? 'worker' : 'direct' });
        isLoadingEmbeddings = false;
    }
}

/**
 * Initialize API key from localStorage
 */
function initApiKey() {
    apiKey = localStorage.getItem('hc_openai_key');
    if (apiKey) {
        showApiKeySetStatus();
    } else {
        showApiKeyPrompt();
    }
}

/**
 * Show API key prompt
 */
function showApiKeyPrompt() {
    document.getElementById('apiKeyPrompt').style.display = 'block';
    document.getElementById('apiKeySet').style.display = 'none';
}

/**
 * Show API key set status
 */
function showApiKeySetStatus() {
    document.getElementById('apiKeyPrompt').style.display = 'none';
    document.getElementById('apiKeySet').style.display = 'flex';
}

/**
 * Set up event listeners
 */
function setupEventListeners() {
    // Save API key
    document.getElementById('saveApiKey')?.addEventListener('click', saveApiKey);

    // Edit API key
    document.getElementById('editApiKey')?.addEventListener('click', () => {
        showApiKeyPrompt();
        document.getElementById('apiKeyInput').focus();
    });

    // Send query
    document.getElementById('sendButton')?.addEventListener('click', handleSendQuery);

    // Enter key to send (Shift+Enter for new line)
    document.getElementById('queryInput')?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSendQuery();
        }
    });

    // Clear chat
    document.getElementById('clearChat')?.addEventListener('click', clearChat);

    // API key input - Enter to save
    document.getElementById('apiKeyInput')?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            saveApiKey();
        }
    });

    document.getElementById('toggleRuntimeConfig')?.addEventListener('click', () => {
        const body = document.getElementById('runtimeConfigBody');
        if (!body) return;
        body.style.display = body.style.display === 'none' ? 'block' : 'none';
    });

    document.getElementById('applyRuntimeProvider')?.addEventListener('click', async () => {
        await applyRuntimeProviderSelection();
    });

    document.getElementById('runtimeProviderSelect')?.addEventListener('change', async () => {
        await applyRuntimeProviderSelection();
    });

    document.getElementById('applyRuntimeChatProvider')?.addEventListener('click', () => {
        applyRuntimeChatProviderSelection();
    });

    document.getElementById('runtimeChatProviderSelect')?.addEventListener('change', applyRuntimeChatProviderSelection);
    document.getElementById('runtimeChatModelSelect')?.addEventListener('change', applyRuntimeChatModelSelection);
    document.getElementById('runtimeEmbeddingModelSelect')?.addEventListener('change', applyRuntimeEmbeddingModelSelection);
}

/**
 * Save API key to localStorage
 */
function saveApiKey() {
    const input = document.getElementById('apiKeyInput');
    const key = input.value.trim();

    if (!key) {
        alert('Please enter your API key');
        return;
    }

    if (!key.startsWith('sk-')) {
        alert('Invalid API key format. OpenAI keys start with "sk-"');
        return;
    }

    apiKey = key;
    localStorage.setItem('hc_openai_key', key);
    input.value = '';
    showApiKeySetStatus();

    console.log('API key saved successfully');

    // Focus on query input
    document.getElementById('queryInput').focus();
}

/**
 * Get current language from URL or localStorage
 */
function getCurrentLanguage() {
    const urlParams = new URLSearchParams(window.location.search);
    const urlLang = urlParams.get('lang');
    const storedLang = localStorage.getItem('preferredLanguage');
    return urlLang || storedLang || 'en';
}

/**
 * Update input placeholders based on language
 */
function updatePlaceholders() {
    const lang = getCurrentLanguage();

    const apiKeyInput = document.getElementById('apiKeyInput');
    if (apiKeyInput) {
        const placeholder = apiKeyInput.getAttribute(`data-placeholder-${lang}`);
        if (placeholder) apiKeyInput.placeholder = placeholder;
    }

    const queryInput = document.getElementById('queryInput');
    if (queryInput) {
        const placeholder = queryInput.getAttribute(`data-placeholder-${lang}`);
        if (placeholder) queryInput.placeholder = placeholder;
    }
}

/**
 * Detect language of text (English or Hindi)
 */
function detectLanguage(text) {
    // Check for Devanagari Unicode characters (U+0900 to U+097F)
    const devanagariRegex = /[\u0900-\u097F]/;
    return devanagariRegex.test(text) ? 'hi' : 'en';
}

/** Get query vectors using the registered adapter and its matching index dimensions. */
async function getQueryEmbedding(query) {
    const selection = runtimeEmbeddingsConfig;
    assertEmbeddingProviderSelectable(selection.provider);
    const config = selection.providerConfig;
    let url, headers = { 'Content-Type': 'application/json' }, body;
    if (WORKER_URL) {
        url = WORKER_URL;
        headers = quotaClient().headers();
        body = { type: config.worker_type, model: selection.model, input: query, questionId: activeQuestionId, questionDay: activeQuestionDay };
    } else {
        if (config.api === 'bedrock_cohere') throw new Error('Bedrock embeddings require the configured Worker');
        const request = buildEmbeddingRequest(selection, query);
        url = request.url;
        body = request.body;
        const key = config.api === 'openai_embeddings' ? apiKey : localStorage.getItem(HF_API_TOKEN_STORAGE_KEY);
        if (config.api === 'openai_embeddings' && !key) throw new Error('OpenAI API key required for query embeddings');
        if (key) headers.Authorization = 'Bearer ' + key;
    }
    const response = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body) });
    if (WORKER_URL) readGuidanceQuota(response);
    if (!response.ok) {
        const data = await response.json();
        const error = new Error('Embedding request failed (HTTP ' + response.status + ')');
        error.type = data.error?.type;
        error.status = response.status;
        throw error;
    }
    const payload = await response.json();
    // Preserve the established Bedrock Worker response shape.
    const data = config.api === 'bedrock_cohere' && WORKER_URL ? { embeddings: [payload.embedding] } : payload;
    return normalizeEmbeddingResponse(selection, data);
}

/** Find keyword matches without padding empty searches with unrelated verses. */
function findRelevantVersesByKeywords(query, lang) {
    return retrieveKeywordVerses(embeddingsData.verses[lang] || [], query, GUIDANCE_CONFIG);
}

/** Rank all verses, then select a bounded, relevance-first context. */
function findRelevantVerses(queryEmbedding, lang) {
    if (!queryEmbedding) return findRelevantVersesByKeywords(embeddingsData.lastQuery || '', lang);
    return retrieveSemanticVerses(embeddingsData.verses[lang] || [], queryEmbedding, GUIDANCE_CONFIG);
}

/**
 * Get spiritual guidance from the configured chat provider
 */
async function requestGuidanceChat(messages, chatStage = 'answer') {
    try {
        const selection = runtimeChatConfig;
        const requestBody = {
            model: selection.model,
            messages,
            type: `chat_${selection.provider}`
        };

        let response;

        if (WORKER_URL) {
            // Use Cloudflare Worker (no API key needed)
            console.log('Calling Cloudflare Worker:', WORKER_URL);
            response = await fetch(WORKER_URL, {
                method: 'POST',
                headers: quotaClient().headers(),
                body: JSON.stringify({ ...requestBody, questionId: activeQuestionId, questionDay: activeQuestionDay, chatStage }),
                signal: AbortSignal.timeout(45000)
            });
            readGuidanceQuota(response);
        } else {
            if (runtimeChatConfig.provider !== 'openai') {
                throw new Error(`Direct mode supports only OpenAI chat provider, got: ${runtimeChatConfig.provider}`);
            }
            // Use direct OpenAI API (requires user's API key)
            console.log('Calling OpenAI API directly');
            const direct = buildChatRequest(selection, messages);
            response = await fetch(direct.url, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${apiKey}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(direct.body),
                signal: AbortSignal.timeout(45000)
            });
        }

        if (!response.ok) {
            const error = await response.json();
            console.error('Chat request failed with HTTP status:', response.status);
            const apiError = new Error(error.error?.message || `HTTP ${response.status}`);
            apiError.type = error.error?.type;
            apiError.status = response.status;
            throw apiError;
        }

        const data = await response.json();
        const normalized = normalizeChatResponse(data, WORKER_URL ? 'chat_completions' : selection.profile.api);
        return normalized.choices[0].message.content;
    } catch (error) {
        console.error('Guidance request failed.');
        throw error;
    }
}

async function verifyGuidanceCandidates(verses, lang) {
    return loadVerifiedSources(verses, GUIDANCE_COLLECTIONS, lang, async path => {
        const response = await fetch(resolveAssetPath(path), { signal: AbortSignal.timeout(15000) });
        if (!response.ok) throw Error('Published source unavailable');
        return response.json();
    }, sourceRecordCache);
}

async function rerankGuidanceSources(query, sources, lang) {
    const content = await requestGuidanceChat([
        { role: 'system', content: buildRerankPrompt(sources, lang, GUIDANCE_CONFIG.context_verse_limit) },
        ...conversationHistory.slice(-4),
        { role: 'user', content: query }
    ], 'rerank');
    try { return parseSourceSelection(content, sources, GUIDANCE_CONFIG.context_verse_limit); }
    catch {
        const error = Error('Could not verify source selection');
        error.code = 'guidance_unverified_selection';
        throw error;
    }
}

// History contains validated answers, but only current published records may
// supply evidence. Preserve citation order while rebuilding paths from registry.
function previousGuidanceCandidates() {
    try {
        const turn = conversationHistory.at(-1);
        if (turn?.role !== 'assistant') return [];
        const answer = JSON.parse(turn.content);
        if (!Array.isArray(answer.source_ids)) return [];
        return answer.source_ids.slice(0, GUIDANCE_CONFIG.context_verse_limit).flatMap(id => {
            const candidate = candidateFromSourceId(id, GUIDANCE_COLLECTIONS);
            return candidate ? [candidate] : [];
        });
    } catch { return []; }
}

async function getGuidance(query, sources, lang, diagnostics = null) {
    const content = await requestGuidanceChat([
        { role: 'system', content: buildSystemPrompt(sources, lang) },
        ...conversationHistory,
        { role: 'user', content: query }
    ]);
    try {
        const answer = parseGroundedAnswer(content, sources);
        if (diagnostics) diagnostics.answer_validation = 'accepted';
        return answer;
    } catch {
        if (diagnostics) diagnostics.answer_validation = 'rejected';
        return unavailableAnswer(lang, query);
    }
}

/**
 * Main RAG pipeline: handles user query
 */
async function handleSendQuery() {
    const queryInput = document.getElementById('queryInput');
    const query = queryInput.value.trim();

    // Validation
    if (!query) {
        return;
    }

    // Only check for API key if not using Cloudflare Worker
    if (!WORKER_URL && !apiKey) {
        const lang = getCurrentLanguage();
        const errorMsg = lang === 'hi'
            ? 'कृपया पहले अपनी OpenAI API key सेट करें'
            : 'Please set your OpenAI API key first';
        showError(errorMsg);
        return;
    }

    if (!embeddingsData) {
        const lang = getCurrentLanguage();
        const errorMsg = lang === 'hi'
            ? 'एम्बेडिंग लोड हो रही हैं, कृपया प्रतीक्षा करें...'
            : 'Embeddings are loading, please wait...';
        showError(errorMsg);
        return;
    }

    if (isProcessing) {
        return;
    }

    if (WORKER_URL && quotaClient().blocked) {
        await quotaClient().refresh();
        return;
    }

    isProcessing = true;
    const retrievalStarted = Date.now();
    const retrievalSelection = runtimeEmbeddingsConfig;
    let retrievalReported = false;
    const reportRetrieval = (outcome, method, reason) => {
        reportOperationalEvent({ event: 'retrieval', provider: retrievalSelection.provider,
            model: retrievalSelection.model, duration_ms: elapsed(retrievalStarted),
            outcome, method, reason, mode: WORKER_URL ? 'worker' : 'direct' });
        retrievalReported = true;
    };
    activeQuestionId = WORKER_URL ? globalThis.crypto.randomUUID() : null;
    activeQuestionDay = WORKER_URL ? new Date(quotaClient().serverNow).toISOString().slice(0, 10) : null;

    // Clear input and disable send button
    queryInput.value = '';
    updateSendButton(false);

    // Add user message to chat
    addMessage('user', query);

    // Scroll to bottom
    scrollToBottom();

    try {
        // Show loading indicator
        showLoading();

        // Step 1: Detect language
        const queryLang = detectLanguage(query);
        console.log(`Query language: ${queryLang}`);

        // Step 2: Store query for fallback search
        embeddingsData.lastQuery = query;

        // Step 3: Generate query embedding and run retrieval
        console.log(`Generating query embedding via ${runtimeEmbeddingsConfig.provider}/${runtimeEmbeddingsConfig.model}...`);
        let queryEmbedding = null;
        let fallbackReason = 'query_embedding_empty';
        try {
            queryEmbedding = await getQueryEmbedding(query);
        } catch (embeddingError) {
            fallbackReason = 'query_embedding_failed';
            if (['daily_quota_exceeded', 'burst_rate_limit_exceeded', 'duplicate_question'].includes(embeddingError.type)) throw embeddingError;
            const mustUseEmbeddings = runtimeEmbeddingsConfig.provider === 'bedrock-cohere';
            if (mustUseEmbeddings) {
                throw new Error(`Bedrock embeddings unavailable: ${embeddingError.message}`);
            }
            // Keep guidance available for non-Bedrock providers if live embedding lookup fails.
            console.warn('Query embedding failed; using keyword retrieval.');
        }
        let retrieval;
        if (queryEmbedding) {
            console.log('Finding relevant verses using semantic similarity...');
            retrieval = findRelevantVerses(queryEmbedding, queryLang);
        } else {
            if (runtimeEmbeddingsConfig.provider === 'bedrock-cohere') {
                throw new Error('Bedrock embeddings unavailable: query embedding is empty');
            }
            console.log('No query embedding available for active provider; using keyword fallback.');
            retrieval = findRelevantVersesByKeywords(query, queryLang);
        }
        const minimum = queryEmbedding ? GUIDANCE_CONFIG.min_semantic_similarity : GUIDANCE_CONFIG.keyword_min_coverage;
        const standaloneCandidates = GUIDANCE_CONFIG.rerank_enabled
            ? retrieval.candidates.filter(verse => verse.similarity > 0 && verse.similarity >= minimum)
            : retrieval.selected;
        // A short follow-up may have no standalone matches. Reverify preceding
        // citations in this query's language before concluding evidence is absent.
        const priorCandidates = previousGuidanceCandidates();
        const seen = new Set();
        const candidates = [...priorCandidates, ...standaloneCandidates].filter(verse => {
            if (seen.has(verse.url)) return false;
            seen.add(verse.url);
            return true;
        }).slice(0, GUIDANCE_CONFIG.candidate_pool_size);
        let diagnostics = null;
        if (GUIDANCE_CONFIG.developer_diagnostics) {
            const describe = verse => {
                try { return { id: sourceIdentity(verse, GUIDANCE_COLLECTIONS).id, score: verse.similarity }; }
                catch { return { id: 'invalid-source', score: verse.similarity }; }
            };
            diagnostics = { method: queryEmbedding ? 'semantic' : 'keyword',
                candidates: retrieval.candidates.map(describe), dense_selected: retrieval.selected.map(describe),
                prior_context: priorCandidates.map(verse => sourceIdentity(verse, GUIDANCE_COLLECTIONS).id),
                rerank_enabled: GUIDANCE_CONFIG.rerank_enabled, reranked: [], cited: [] };
            window.hanumanGuidanceDiagnostics = diagnostics;
        } else delete window.hanumanGuidanceDiagnostics;

        if (!candidates.length) {
            reportRetrieval('success', queryEmbedding ? 'semantic' : 'keyword', queryEmbedding ? 'none' : fallbackReason);
            hideLoading();
            addMessage('assistant', unavailableAnswer(queryLang, query));
            return;
        }
        const verified = await verifyGuidanceCandidates(candidates, queryLang);
        if (diagnostics) diagnostics.unavailable_sources = verified.failed;
        if (!verified.sources.length) {
            const error = Error('No published sources could be verified');
            error.code = 'guidance_source_unavailable';
            throw error;
        }
        const sources = GUIDANCE_CONFIG.rerank_enabled
            ? await rerankGuidanceSources(query, verified.sources, queryLang)
            : verified.sources.slice(0, GUIDANCE_CONFIG.context_verse_limit);
        if (diagnostics) diagnostics.reranked = sources.map(source => source.id);
        reportRetrieval('success', queryEmbedding ? 'semantic' : 'keyword', queryEmbedding ? 'none' : fallbackReason);
        if (!sources.length) {
            hideLoading();
            addMessage('assistant', unavailableAnswer(queryLang, query));
            return;
        }

        const answer = await getGuidance(query, sources, queryLang, diagnostics);
        const citedSources = answer.source_ids.map(id => sources.find(source => source.id === id));
        if (diagnostics) diagnostics.cited = [...answer.source_ids];
        hideLoading();
        addMessage('assistant', answer, citedSources);
        conversationHistory.push(
            { role: 'user', content: query },
            { role: 'assistant', content: JSON.stringify(answer) }
        );

        // Keep conversation history manageable (last 10 messages)
        if (conversationHistory.length > 10) {
            conversationHistory = conversationHistory.slice(-10);
        }

    } catch (error) {
        hideLoading();

        if (!retrievalReported) reportRetrieval('failure', 'none', 'retrieval_failed');
        console.error('Guidance pipeline failed.');

        const lang = getCurrentLanguage();
        let errorMsg = lang === 'hi'
            ? 'त्रुटि: कुछ गलत हो गया। कृपया पुनः प्रयास करें।'
            : 'Error: Something went wrong. Please try again.';

        if (error.code === 'guidance_unverified_selection' || error.code === 'guidance_source_unavailable') {
            errorMsg = lang === 'hi'
                ? 'संबंधित स्रोतों की पुष्टि नहीं हो पाई। कृपया दोबारा प्रयास करें या किसी खास पद के बारे में पूछें।'
                : 'I couldn’t verify the relevant sources. Please retry or ask about a specific verse.';
        }

        const rateLimitMessage = getChatRateLimitMessage(error, lang);
        if (rateLimitMessage) {
            errorMsg = rateLimitMessage;
        } else if (error.message.includes('API key') || error.message.includes('Bearer')) {
            errorMsg = lang === 'hi'
                ? 'अमान्य OpenAI API key। कृपया अपनी key जांचें और पुनः प्रयास करें।'
                : 'Invalid OpenAI API key. Please check your key and try again.';
        } else if (error.message.includes('quota') || error.message.includes('insufficient_quota')) {
            errorMsg = lang === 'hi'
                ? 'OpenAI API सीमा पार हो गई। कृपया अपने खाते में क्रेडिट जोड़ें।'
                : 'OpenAI API quota exceeded. Please add credits to your account.';
            console.error('💡 To fix: Add credits at https://platform.openai.com/account/billing');
        } else if (error.message.includes('rate limit')) {
            errorMsg = lang === 'hi'
                ? 'API सीमा पार हो गई। कृपया बाद में पुनः प्रयास करें।'
                : 'Rate limit exceeded. Please try again later.';
        } else if (error.message.includes('HuggingFace')) {
            errorMsg = lang === 'hi'
                ? 'एम्बेडिंग सेवा त्रुटि। कृपया बाद में पुनः प्रयास करें।'
                : 'Embedding service error. Please try again later.';
        }

        showError(errorMsg);
    } finally {
        isProcessing = false;
        activeQuestionId = null;
        activeQuestionDay = null;
        if (WORKER_URL) void quotaClient().refresh();
        updateSendButton(true);
    }
}

/** Display plain text and one application-owned Sources section. */
function addMessage(role, content, sources = null) {
    const messageList = document.getElementById('messageList');
    const hi = getCurrentLanguage() === 'hi';
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${role}`;
    const contentDiv = document.createElement('div');
    contentDiv.className = 'message-content';
    const appendText = (tag, text, parent = contentDiv) => {
        const node = document.createElement(tag); node.textContent = text; parent.appendChild(node); return node;
    };
    if (role === 'assistant' && content && typeof content === 'object') {
        if (content.reflection) {
            appendText('h3', hi ? 'मार्गदर्शन' : 'Guidance');
            appendText('p', content.reflection);
        }
        if (content.practices.length) {
            appendText('h3', hi ? 'आज आज़माएँ' : 'Try today');
            const list = document.createElement('ol');
            for (const practice of content.practices) appendText('li', practice, list);
            contentDiv.appendChild(list);
        }
        if (content.uncertainty) appendText('p', content.uncertainty).className = 'answer-reading-note';
    } else appendText('p', String(content));

    if (sources?.length) {
        const section = document.createElement('section'); section.className = 'verse-citations';
        appendText('h3', hi ? `स्रोत (${sources.length})` : `Sources (${sources.length})`, section);
        for (const source of sources) {
            const card = document.createElement('div'); card.className = 'citation-card';
            const link = document.createElement('a');
            link.href = BASE_URL + source.url + '?lang=' + (hi ? 'hi' : 'en');
            link.textContent = source.label; card.appendChild(link);
            appendText('p', source.kind === 'background' ? (hi ? 'समीक्षित पृष्ठभूमि-सार' : 'Reviewed background summary')
                : (hi ? 'प्रकाशित अर्थ' : 'Published translation'), card).className = 'answer-reading-note';
            appendText(source.kind === 'background' ? 'p' : 'blockquote', source.quote, card).className = 'source-translation';
            if (source.kind === 'background') {
                appendText('p', hi ? 'मूल संदर्भ: गांगुली का अंग्रेज़ी अनुवाद' : 'Source excerpt: Ganguli’s English translation', card);
                appendText('blockquote', source.evidence, card).lang = 'en';
            }
            section.appendChild(card);
        }
        contentDiv.appendChild(section);
    }
    messageDiv.appendChild(contentDiv);
    messageList.appendChild(messageDiv);
    scrollToBottom();
}

/**
 * Show loading indicator
 */
function showLoading() {
    document.getElementById('loadingIndicator').style.display = 'flex';
    scrollToBottom();
}

/**
 * Hide loading indicator
 */
function hideLoading() {
    document.getElementById('loadingIndicator').style.display = 'none';
}

/**
 * Show error message
 */
function showError(message) {
    const messageList = document.getElementById('messageList');

    const errorDiv = document.createElement('div');
    errorDiv.className = 'error-message';
    errorDiv.textContent = message;

    messageList.appendChild(errorDiv);
    scrollToBottom();
}

/**
 * Scroll chat to bottom
 */
function scrollToBottom() {
    const chatContainer = document.getElementById('chatContainer');
    setTimeout(() => {
        chatContainer.scrollTop = chatContainer.scrollHeight;
    }, 100);
}

/**
 * Update send button state
 */
function updateSendButton(enabled) {
    const sendButton = document.getElementById('sendButton');
    if (sendButton) sendButton.disabled = !enabled || (WORKER_URL && (!guidanceQuota || guidanceQuota.blocked));
}

/**
 * Clear chat history
 */
function clearChat() {
    const lang = getCurrentLanguage();
    const confirmMsg = lang === 'hi'
        ? 'क्या आप सभी संदेश साफ़ करना चाहते हैं?'
        : 'Are you sure you want to clear all messages?';

    if (!confirm(confirmMsg)) {
        return;
    }

    document.getElementById('messageList').innerHTML = '';
    conversationHistory = [];
    console.log('Chat cleared');
}

/**
 * Initialize on page load
 */
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initGuidanceSystem);
} else {
    initGuidanceSystem();
}

// Handle language changes
window.addEventListener('storage', (e) => {
    if (e.key === 'preferredLanguage') {
        updatePlaceholders();
        populateEmbeddingProviders();
    }
});
