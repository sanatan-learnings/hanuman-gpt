// Shared by the browser and Worker. Only server-owned profiles select upstream settings.
export function resolveChatModel(providers, provider, model) {
    const providerConfig = Object.hasOwn(providers, provider) ? providers[provider] : null;
    if (!providerConfig) throw new Error('Unsupported chat provider');
    const modelId = model || providerConfig.default_model;
    const profile = Object.hasOwn(providerConfig.models, modelId) ? providerConfig.models[modelId] : null;
    if (!profile) throw new Error('Unsupported chat model for this provider');
    return { provider, model: modelId, providerConfig, profile };
}

export function buildChatRequest(selection, messages) {
    const { model, profile, providerConfig } = selection;
    const responses = profile.api === 'responses';
    if (!responses && profile.api !== 'chat_completions') throw new Error('Unsupported chat API');
    return {
        url: `${providerConfig.base_url}/${responses ? 'responses' : 'chat/completions'}`,
        body: {
            ...profile.options,
            model,
            [responses ? 'input' : 'messages']: messages,
            [profile.token_parameter]: profile.max_output_tokens,
            ...(responses ? { store: false } : {})
        }
    };
}

export function normalizeChatResponse(data, api) {
    let content;
    let finishReason;
    if (api === 'responses') {
        if (data.status === 'incomplete') throw new Error('The answer reached its output limit. Please retry with a shorter question.');
        content = (data.output || []).filter(item => item.type === 'message' && item.role === 'assistant')
            .flatMap(item => item.content || []).filter(item => item.type === 'output_text')
            .map(item => item.text).join('\n');
        finishReason = 'stop';
    } else {
        content = data.choices?.[0]?.message?.content;
        finishReason = data.choices?.[0]?.finish_reason;
        if (finishReason === 'length') throw new Error('The answer reached its output limit. Please retry with a shorter question.');
    }
    if (typeof content !== 'string' || !content.trim() || /<\/?think(?:ing)?>/i.test(content)) {
        throw new Error('The model did not return a usable answer. Please retry or choose another model.');
    }
    return {
        choices: [{ message: { role: 'assistant', content }, finish_reason: finishReason }],
        usage: data.usage
    };
}
