// Opt-in live comparison. Uses public synthetic prompts, never visitor conversations.
import { readFile, open } from 'node:fs/promises';
import { performance } from 'node:perf_hooks';
import providers from '../_data/chat-providers.json' with { type: 'json' };
import { buildSystemPrompt } from '../assets/js/chat-prompt.mjs';
import { resolveChatModel, buildChatRequest, normalizeChatResponse } from '../assets/js/chat-protocol.mjs';

const outputIndex = process.argv.indexOf('--output');
const output = outputIndex >= 0 ? process.argv[outputIndex + 1] : null;
if (!output || output.startsWith('--')) {
    console.error('Usage: node --env-file=.dev.vars scripts/evaluate-chat-models.mjs --output /private/tmp/chat-evaluation.jsonl');
    process.exit(2);
}
const key = process.env.NVIDIA_API_KEY;
if (!key) {
    console.error('Set NVIDIA_API_KEY to a public build.nvidia.com key. No requests sent.');
    process.exit(2);
}
const fixture = JSON.parse(await readFile(new URL('../tests/fixtures/chat-evaluation.json', import.meta.url), 'utf8'));
const models = ['nvidia/nemotron-3-ultra-550b-a55b', 'nvidia/nemotron-3.5-lightning-30b-a3b'];
// Exclusive creation avoids accidentally replacing earlier results. Keep reports outside the repo.
const report = await open(output, 'wx', 0o600);
const runAt = new Date().toISOString();
let failures = 0;
try {
    // Alternate which model goes first to reduce order bias; requests are sequential.
    for (const [index, item] of fixture.cases.entries()) {
        for (const model of index % 2 ? [...models].reverse() : models) {
            const selection = resolveChatModel(providers, 'nvidia-api', model);
            const messages = [
                { role: 'system', content: buildSystemPrompt(fixture.verses, item.language) },
                { role: 'user', content: item.query }
            ];
            for (const turn of item.followUp ? [1, 2] : [1]) {
                const request = buildChatRequest(selection, messages);
                const started = performance.now();
                let answer;
                const record = { runAt, case: item.id, language: item.language, model, turn,
                    review: item.review, manualVerdict: null, costUsd: null };
                try {
                    const response = await fetch(request.url, {
                        method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
                        body: JSON.stringify({ ...request.body, stream: false }), signal: AbortSignal.timeout(45000)
                    });
                    record.httpStatus = response.status;
                    if (!response.ok) {
                        // Do not persist raw upstream errors; they may contain sensitive metadata.
                        record.error = `Provider HTTP ${response.status}`;
                    } else {
                        const data = await response.json();
                        record.usage = data.usage;
                        answer = normalizeChatResponse(data, selection.profile.api).choices[0].message.content;
                        record.answer = answer;
                        record.hasDevanagari = /[\u0900-\u097f]/u.test(answer);
                    }
                } catch (error) {
                    record.error = error.name === 'TimeoutError' ? 'Provider timeout' : 'No usable provider answer';
                }
                record.latencyMs = Math.round(performance.now() - started);
                if (!answer) failures++;
                await report.write(`${JSON.stringify(record)}\n`);
                console.log(`${item.id} | ${model} | turn ${turn} | ${answer ? 'answer received' : record.error} | ${record.latencyMs} ms`);
                if (!answer) break;
                messages.push({ role: 'assistant', content: answer }, { role: 'user', content: item.followUp || '' });
            }
        }
    }
} finally {
    await report.close();
}
console.log(`Report saved. Cost is unset; apply actual account rates to recorded usage. Manual review is required. Failed requests: ${failures}.`);
if (failures) process.exitCode = 1;
