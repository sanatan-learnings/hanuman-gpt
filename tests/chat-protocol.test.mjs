import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveChatModel, buildChatRequest, normalizeChatResponse } from '../assets/js/chat-protocol.mjs';

// Protocol fixture only: no internal Hub model is configured in the application.
const fixture = { example: { base_url: 'https://api.example/v1', default_model: 'response-model',
    models: { 'response-model': { api: 'responses', token_parameter: 'max_output_tokens',
        max_output_tokens: 4096, options: { reasoning: { effort: 'low' } } } } } };

test('Responses protocol uses supported options and returns only final assistant text', () => {
    const messages = [{ role: 'user', content: 'Question' }];
    const request = buildChatRequest(resolveChatModel(fixture, 'example'), messages);
    assert.equal(request.url, 'https://api.example/v1/responses');
    assert.deepEqual(request.body.input, messages);
    assert.equal(request.body.max_output_tokens, 4096);
    assert.equal(request.body.max_tokens, undefined);
    assert.equal(request.body.temperature, undefined);
    assert.equal(request.body.store, false);
    const result = normalizeChatResponse({ status: 'completed', output: [
        { type: 'reasoning', summary: [{ text: 'private reasoning' }] },
        { type: 'message', role: 'assistant', content: [{ type: 'output_text', text: 'Final answer' }] }
    ] }, 'responses');
    assert.equal(result.choices[0].message.content, 'Final answer');
    assert.ok(!JSON.stringify(result).includes('private reasoning'));
});

test('Responses incomplete and reasoning-only output fail instead of returning an answer', () => {
    for (const data of [
        { status: 'incomplete', output: [] },
        { status: 'completed', output: [{ type: 'reasoning', summary: [{ text: 'hidden' }] }] }
    ]) assert.throws(() => normalizeChatResponse(data, 'responses'));
});
