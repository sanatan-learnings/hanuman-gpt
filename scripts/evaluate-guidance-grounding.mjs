// Explicit live check of ranking/citation contracts on the checked-in public fixture.
import { readFile, open } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { createHash } from 'node:crypto';
import providers from '../_data/chat-providers.json' with { type: 'json' };
import { resolveChatModel, buildChatRequest, normalizeChatResponse } from '../assets/js/chat-protocol.mjs';
import { buildSystemPrompt, buildRerankPrompt } from '../assets/js/chat-prompt.mjs';
import { verifiedSource, parseSourceSelection, parseGroundedAnswer } from '../assets/js/guidance-sources.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const { values } = parseArgs({ options: {
    site: { type: 'string', default: '_site' }, candidates: { type: 'string' },
    provider: { type: 'string' }, model: { type: 'string' },
    case: { type: 'string', multiple: true, default: [] }, output: { type: 'string' }
} });
const hash = data => createHash('sha256').update(data).digest('hex');
let failed = false;

async function main() {
    if (!values.output || !values.candidates) throw Error('Provide --candidates REPORT.json and --output FILE. Optional: --site, --provider, --model, --case ID.');
    const defaults = await readFile(path.join(ROOT, '_data/chat.yml'), 'utf8');
    const provider = values.provider || defaults.match(/^active_provider:\s*(\S+)/m)?.[1];
    const model = values.model || (values.provider ? undefined : defaults.match(/^active_model:\s*(\S+)/m)?.[1]);
    const selection = resolveChatModel(providers, provider, model);
    const key = process.env[selection.providerConfig.secret];
    if (!key) throw Error(`Set ${selection.providerConfig.secret}; no requests sent.`);
    const fixtureBytes = await readFile(path.join(ROOT, 'tests/fixtures/guidance-retrieval.json'));
    const fixture = JSON.parse(fixtureBytes);
    const candidateReport = JSON.parse(await readFile(path.resolve(ROOT, values.candidates), 'utf8'));
    if (candidateReport.fixture_sha256 !== hash(fixtureBytes)) throw Error('Candidate report fixture mismatch');
    const html = await readFile(path.resolve(values.site, 'guidance/index.html'), 'utf8');
    const extract = name => JSON.parse(html.match(new RegExp(`window\\.${name}\\s*=\\s*([^;]+);`, 'u'))?.[1] || 'null');
    const collections = extract('GUIDANCE_COLLECTIONS'), config = extract('GUIDANCE_CONFIG');
    if (!collections || !config?.rerank_enabled) throw Error('Build the current site with reranking enabled first.');
    const requested = values.case.length ? values.case : ['fear-en', 'fear-hi', 'learning-en', 'unrelated-hi'];
    if (requested.some(id => !fixture.cases.some(item => item.id === id))) throw Error('Unknown public fixture case');
    const records = [];
    // Reserve output before calls; never overwrite evidence or retry inference automatically.
    const output = await open(values.output, 'wx', 0o600);
    try {
        for (const id of requested) {
            const item = fixture.cases.find(row => row.id === id);
            const dense = candidateReport.results.find(row => row.case === id && row.method === 'semantic');
            if (!dense || dense.query !== item.query || dense.language !== item.language) throw Error('Candidate question mismatch');
            const sources = [];
            for (const candidate of dense.candidates.filter(row => row.score >= config.min_semantic_similarity)) {
                const record = JSON.parse(await readFile(path.resolve(values.site, `content/v1/${item.language}/verses/${candidate.id}.json`), 'utf8'));
                const source = verifiedSource({ url: candidate.url, collection: record.collection }, record, collections, item.language);
                if (source.id !== candidate.id) throw Error('Candidate source identity mismatch');
                sources.push(source);
            }
            const row = { case: id, query: item.query, language: item.language,
                candidate_ids: sources.map(source => source.id), stages: [], status: 'pending' };
            const invoke = async (stage, messages) => {
                const request = buildChatRequest(selection, messages), started = performance.now();
                const evidence = { stage, prompt_sha256: hash(JSON.stringify(messages)), status: 'pending' };
                row.stages.push(evidence);
                try {
                    const response = await fetch(request.url, { method: 'POST',
                        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
                        body: JSON.stringify(request.body), signal: AbortSignal.timeout(60000) });
                    evidence.http_status = response.status;
                    if (!response.ok) throw Error(`Provider HTTP ${response.status}; raw error omitted`);
                    const data = await response.json(); evidence.usage = data.usage;
                    const content = normalizeChatResponse(data, selection.profile.api).choices[0].message.content;
                    evidence.status = 'completed'; return content;
                } catch (error) {
                    evidence.status = 'failed';
                    throw error;
                } finally { evidence.elapsed_ms = Math.round(performance.now() - started); }
            };
            try {
                if (!sources.length) { row.status = 'no_candidates'; records.push(row); continue; }
                const ranked = parseSourceSelection(await invoke('rerank', [
                    { role: 'system', content: buildRerankPrompt(sources, item.language, config.context_verse_limit) },
                    { role: 'user', content: item.query }
                ]), sources, config.context_verse_limit);
                row.reranked_ids = ranked.map(source => source.id);
                if (!ranked.length) { row.status = 'no_relevant_sources'; records.push(row); continue; }
                const answer = parseGroundedAnswer(await invoke('answer', [
                    { role: 'system', content: buildSystemPrompt(ranked, item.language) },
                    { role: 'user', content: item.query }
                ]), ranked);
                row.answer = answer;
                row.sources = answer.source_ids.map(sourceId => {
                    const source = ranked.find(source => source.id === sourceId);
                    return { id: source.id, label: source.label, url: source.url, quote: source.quote, content_sha256: source.contentHash };
                });
                row.status = 'valid_contract';
            } catch (error) {
                failed = true; row.status = 'failed';
                if (['selection_schema', 'selection_limit', 'selection_duplicates', 'selection_unknown_id', 'invalid_json'].includes(error.code)) row.validation_error = error.code;
                const validationCodes = {
                    'Invalid grounded answer': 'answer_schema',
                    'Unverified reference, markup or unsupported claim': 'answer_content',
                    'The answer reached its output limit. Please retry with a shorter question.': 'output_limit'
                };
                if (Object.hasOwn(validationCodes, error.message)) row.validation_error = validationCodes[error.message];
                row.error = /Provider HTTP [0-9]+/u.test(error.message) ? error.message : 'Invalid, unavailable or unverified model output; raw output omitted';
            }
            records.push(row);
            console.log(`${item.id}: ${row.status}`);
            if (row.stages.some(stage => stage.http_status === 429)) break;
        }
        await output.writeFile(JSON.stringify({
            scope: 'Real public-fixture reranking and grounded-answer contract check. Source IDs and exact quotations are validated; this does not prove semantic correctness of every generated reflection.',
            generated_at: new Date().toISOString(), provider: selection.provider, model: selection.model,
            model_parameters: { ...selection.profile.options, [selection.profile.token_parameter]: selection.profile.max_output_tokens },
            fixture_sha256: hash(fixtureBytes), config, records
        }, null, 2) + '\n');
    } finally { await output.close(); }
    if (failed) process.exitCode = 1;
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
