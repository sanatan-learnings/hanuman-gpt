// Bounded operational fields only. Never accept questions, answers, errors or URLs.
const COMMON_KEYS = ['event', 'provider', 'model', 'duration_ms', 'outcome', 'mode'];
const RETRIEVAL_KEYS = ['method', 'reason'];
const METHODS = ['semantic', 'keyword', 'none'];
const REASONS = ['none', 'query_embedding_failed', 'query_embedding_empty', 'retrieval_failed'];

export function validateBrowserEvent(value, providers) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('Invalid event');
    if (!['index_load', 'retrieval'].includes(value.event)) throw Error('Invalid event');
    const keys = value.event === 'retrieval' ? [...COMMON_KEYS, ...RETRIEVAL_KEYS] : COMMON_KEYS;
    if (Object.keys(value).some(key => !keys.includes(key)) || keys.some(key => !Object.hasOwn(value, key))) throw Error('Invalid fields');
    if (typeof value.provider !== 'string' || typeof value.model !== 'string') throw Error('Invalid model');
    if (!Object.hasOwn(providers, value.provider) || !Object.hasOwn(providers[value.provider].models, value.model)) throw Error('Invalid model');
    if (!Number.isInteger(value.duration_ms) || value.duration_ms < 0 || value.duration_ms > 300000) throw Error('Invalid duration');
    if (!['success', 'failure'].includes(value.outcome) || !['worker', 'direct'].includes(value.mode)) throw Error('Invalid outcome');
    if (value.event === 'retrieval') {
        if (!METHODS.includes(value.method) || !REASONS.includes(value.reason)) throw Error('Invalid retrieval');
        if (value.outcome === 'success' && value.method === 'none') throw Error('Invalid retrieval');
        if (value.method === 'semantic' && (value.outcome !== 'success' || value.reason !== 'none')) throw Error('Invalid retrieval');
        if (value.method === 'keyword' && (value.outcome !== 'success' || !['query_embedding_failed', 'query_embedding_empty'].includes(value.reason))) throw Error('Invalid retrieval');
        if (value.outcome === 'failure' && (value.method !== 'none' || value.reason !== 'retrieval_failed')) throw Error('Invalid retrieval');
    }
    return { schema_version: 1, source: 'browser', ...Object.fromEntries(keys.map(key => [key, value[key]])) };
}

export function elapsed(start) {
    return Math.max(0, Math.min(300000, Math.round(Date.now() - start)));
}
