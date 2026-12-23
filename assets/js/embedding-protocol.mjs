// Shared browser/Worker registry resolution and provider-specific query adapters.
export function resolveEmbeddingModel(providers, indexes, provider, model) {
    const providerConfig = Object.hasOwn(providers, provider) ? providers[provider] : null;
    if (!providerConfig || providerConfig.enabled === false) throw new Error('Unsupported embeddings provider');
    if (model !== undefined && model !== null && typeof model !== 'string') throw new Error('Embeddings model must be a string');
    const modelId = model || providerConfig.default_model;
    const profile = Object.hasOwn(providerConfig.models, modelId) ? providerConfig.models[modelId] : null;
    if (!profile) throw new Error('Unsupported embeddings model for this provider');
    const index = Object.hasOwn(indexes, profile.index) ? indexes[profile.index] : null;
    if (!index || index.provider !== provider || index.model !== modelId || index.dimensions !== profile.dimensions || !index.index_path) {
        throw new Error('Embedding model requires a matching registered index');
    }
    return { provider, model: modelId, providerConfig, profile, index, indexPath: index.index_path };
}

export function buildEmbeddingRequest(selection, input, purpose = 'query') {
    const { providerConfig: config, profile, model } = selection;
    if (!['query', 'passage'].includes(purpose)) throw new Error('Invalid embeddings purpose');
    const inputs = purpose === 'passage' && Array.isArray(input) ? input : [input];
    if (!inputs.length || !inputs.every(text => typeof text === 'string' && text.trim())) throw new Error('Embeddings input must be non-empty text');
    const options = purpose === 'passage' ? profile.passage_options : profile.query_options;
    if (purpose === 'passage' && !options) throw new Error('No registered passage settings for this model');
    switch (config.api) {
        case 'openai_embeddings':
            return { url: `${config.base_url}/embeddings`, body: { ...options, model, input } };
        case 'huggingface_features':
            return { url: `${config.base_url}/${encodeURIComponent(model)}`, body: { ...options, inputs: input } };
        case 'bedrock_cohere':
            return { body: { ...options, texts: [input] } };
        default: throw new Error('Unsupported embeddings API');
    }
}

export function validateEmbeddingVector(vector, dimensions) {
    if (!Array.isArray(vector) || vector.length !== dimensions || !vector.every(value => typeof value === 'number' && Number.isFinite(value))) {
        throw new Error(`Invalid embedding vector: expected ${dimensions} finite values`);
    }
    return vector;
}

export function normalizeEmbeddingResponse(selection, payload) {
    let vector;
    switch (selection.providerConfig.api) {
        case 'openai_embeddings': vector = payload?.data?.[0]?.embedding; break;
        case 'bedrock_cohere': vector = payload?.embeddings?.[0]; break;
        case 'huggingface_features': {
            if (!Array.isArray(payload) || !payload.length) throw new Error('Missing Hugging Face embedding');
            if (!Array.isArray(payload[0])) { vector = payload; break; }
            payload.forEach(row => validateEmbeddingVector(row, selection.profile.dimensions));
            vector = payload[0].map((_, i) => payload.reduce((sum, row) => sum + row[i], 0) / payload.length);
            break;
        }
        default: throw new Error('Unsupported embeddings API');
    }
    return validateEmbeddingVector(vector, selection.profile.dimensions);
}

export function validateEmbeddingMetadata(selection, payload, required = false) {
    const expected = { provider: selection.provider, model: selection.model, dimensions: selection.profile.dimensions };
    if (selection.profile.passage_options) {
        for (const key of ['query_options', 'passage_options']) {
            const configured = selection.profile[key];
            const actual = payload[key];
            if ((required || actual !== undefined) && (!actual || Object.keys(actual).length !== Object.keys(configured).length || Object.entries(configured).some(([name, value]) => actual[name] !== value))) {
                throw new Error('Embeddings retrieval settings mismatch: ' + key);
            }
        }
    }
    for (const [key, value] of Object.entries(expected)) {
        if ((required || payload[key] !== undefined) && payload[key] !== value) throw new Error(`Embeddings ${key} mismatch: expected ${value}, got ${payload[key]}`);
    }
}
