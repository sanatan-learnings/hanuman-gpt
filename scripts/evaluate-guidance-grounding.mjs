// Explicit live check of ranking/citation contracts on the checked-in public fixture.
import { readFile, open } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { createHash } from 'node:crypto';
import providers from '../_data/chat-providers.json' with { type: 'json' };
import { resolveChatModel, buildChatRequest, normalizeChatResponse } from '../assets/js/chat-protocol.mjs';
import { buildSystemPrompt, buildRerankPrompt } from '../assets/js/chat-prompt.mjs';
import { verifiedSource, candidateFromSourceId, unavailableAnswer, parseSourceSelection, parseGroundedAnswer } from '../assets/js/guidance-sources.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const { values } = parseArgs({ options: {
    site: { type: 'string', default: '_site' }, candidates: { type: 'string' },
    provider: { type: 'string' }, model: { type: 'string' },
    case: { type: 'string', multiple: true, default: [] }, output: { type: 'string' },
    quality: { type: 'boolean', default: false }, repeat: { type: 'string', default: '1' }
} });
const hash = data => createHash('sha256').update(data).digest('hex');
let failed = false;

async function main() {
    if (values.quality) return runQuality();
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
// Controlled evidence pools exercise answer quality and follow-up state without
// conflating it with retrieval recall. Only public fixture questions are sent.
async function runQuality() {
    if (!values.output || values.candidates) throw Error('Use --quality --output FILE, without --candidates.');
    const repeat = Number(values.repeat);
    if (!Number.isInteger(repeat) || repeat < 1 || repeat > 3) throw Error('--repeat must be 1, 2 or 3.');
    const defaults = await readFile(path.join(ROOT, '_data/chat.yml'), 'utf8');
    const provider = values.provider || defaults.match(/^active_provider:\s*(\S+)/m)?.[1];
    const model = values.model || (values.provider ? undefined : defaults.match(/^active_model:\s*(\S+)/m)?.[1]);
    const selection = resolveChatModel(providers, provider, model);
    const key = process.env[selection.providerConfig.secret];
    if (!key) throw Error(`Set ${selection.providerConfig.secret}; no requests sent.`);
    const bytes = await readFile(path.join(ROOT, 'tests/fixtures/guidance-quality.json'));
    const fixture = JSON.parse(bytes);
    const requested = values.case.length ? values.case : fixture.cases.map(c => c.id);
    if (new Set(requested).size !== requested.length || requested.some(id => !fixture.cases.some(c => c.id === id))) throw Error('Unknown or duplicate quality case.');
    const html = await readFile(path.resolve(values.site, 'guidance/index.html'), 'utf8');
    const extract = name => JSON.parse(html.match(new RegExp(`window\\.${name}\\s*=\\s*([^;]+);`, 'u'))?.[1] || 'null');
    const collections = extract('GUIDANCE_COLLECTIONS'), config = extract('GUIDANCE_CONFIG');
    if (!collections || !config?.rerank_enabled) throw Error('Build the current Guidance page first.');
    // Verify ALL selected records before reserving output or spending inference.
    const prepared = [];
    for (const id of requested) {
        const item = fixture.cases.find(c => c.id === id), turns = [];
        for (const turn of item.turns) {
            if (!['en', 'hi'].includes(turn.language) || !['answer', 'abstain'].includes(turn.expect)) throw Error('Invalid quality fixture turn.');
            const sources = [];
            for (const sourceId of item.sources) {
                const candidate = candidateFromSourceId(sourceId, collections);
                if (!candidate) throw Error(`Unregistered fixture source: ${sourceId}`);
                const background = sourceId.startsWith('background/');
                const recordPath = background ? `assets/data/background/${turn.language}/${sourceId.slice('background/'.length)}.json`
                    : `content/v1/${turn.language}/verses/${sourceId}.json`;
                const record = JSON.parse(await readFile(path.resolve(values.site, recordPath), 'utf8'));
                sources.push(verifiedSource(candidate, record, collections, turn.language));
            }
            turns.push({ ...turn, sources });
        }
        prepared.push({ id, turns });
    }
    const output = await open(values.output, 'wx', 0o600), records = [];
    let stop = false;
    try {
        for (let run = 1; run <= repeat && !stop; run++) for (const item of prepared) {
            if (stop) break;
            const history = [];
            for (let i = 0; i < item.turns.length; i++) {
                const turn = item.turns[i];
                const row = { case: item.id, run, turn: i + 1, query: turn.query, language: turn.language,
                    register: turn.register || turn.language, expected: turn.expect, review_criterion: turn.review,
                    editorial_review: 'required', stages: [], candidate_ids: turn.sources.map(s => s.id), evidence: turn.sources };
                const invoke = async (stage, messages) => {
                    const request = buildChatRequest(selection, messages), started = performance.now();
                    const evidence = { stage, prompt_sha256: hash(JSON.stringify(messages)) };
                    row.stages.push(evidence);
                    try {
                        const response = await fetch(request.url, { method: 'POST',
                            headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
                            body: JSON.stringify(request.body), signal: AbortSignal.timeout(60000) });
                        evidence.http_status = response.status;
                        if (!response.ok) throw Error(`Provider HTTP ${response.status}`);
                        const data = await response.json(); evidence.usage = data.usage;
                        return normalizeChatResponse(data, selection.profile.api).choices[0].message.content;
                    } finally { evidence.elapsed_ms = Math.round(performance.now() - started); }
                };
                try {
                    const selected = turn.sources.length ? parseSourceSelection(await invoke('rerank', [
                        { role: 'system', content: buildRerankPrompt(turn.sources, turn.language, config.context_verse_limit) },
                        ...history.slice(-4), { role: 'user', content: turn.query }
                    ]), turn.sources, config.context_verse_limit) : [];
                    row.selected_ids = selected.map(s => s.id);
                    const answer = selected.length ? parseGroundedAnswer(await invoke('answer', [
                        { role: 'system', content: buildSystemPrompt(selected, turn.language) },
                        ...history, { role: 'user', content: turn.query }
                    ]), selected) : unavailableAnswer(turn.language, turn.query);
                    row.answer = answer;
                    const prose = [answer.reflection, ...answer.practices, answer.uncertainty].join(' ');
                    row.word_count = prose.match(/\S+/gu)?.length || 0;
                    row.sources = answer.source_ids.map(id => selected.find(s => s.id === id));
                    // Store all verified candidates for claim review, including rejected evidence.
                    row.evidence = turn.sources;
                    const abstained = answer.source_ids.length === 0;
                    row.status = abstained === (turn.expect === 'abstain') ? 'contract_pass' : 'expectation_failed';
                    if (turn.expect === 'answer' && turn.language === 'hi' && !/[\u0900-\u097F]/u.test(prose)) row.status = 'language_script_failed';
                    if (turn.register === 'hinglish' && !abstained && /[\u0900-\u097F]/u.test(prose)) row.status = 'language_script_failed';
                    const allowedLetters = turn.language === 'hi' ? /^[\p{Script=Devanagari}\p{Script=Latin}]$/u : /^\p{Script=Latin}$/u;
                    if ((prose.match(/\p{L}/gu) || []).some(char => !allowedLetters.test(char))) row.status = 'language_script_failed';
                    if (row.status !== 'contract_pass') failed = true;
                    history.push({ role: 'user', content: turn.query }, { role: 'assistant', content: JSON.stringify(answer) });
                    if (history.length > 10) history.splice(0, history.length - 10);
                } catch (error) {
                    failed = true; row.status = 'failed';
                    if (['invalid_json', 'answer_schema', 'answer_length', 'answer_markup', 'answer_reference', 'answer_known_claim'].includes(error.code)) row.validation_error = error.code;
                    if (Number.isFinite(error.wordCount)) row.word_count = error.wordCount;
                    row.error = /^Provider HTTP [0-9]+$/u.test(error.message) ? error.message : 'Invalid, unavailable or unverified output; raw output omitted';
                    // A failed answer is not conversation context in the app either.
                    stop = row.stages.some(stage => stage.http_status === 429 || stage.http_status === 401 || stage.http_status === 403);
                }
                records.push(row);
                console.log(`${row.case}/${run}/${row.turn}: ${row.status}`);
                if (stop) break;
            }
        }
        await output.writeFile(JSON.stringify({
            scope: 'Controlled public-source answer-quality pilot, not a retrieval benchmark. Contract/script checks do not prove claim support, natural language or semantic quality; review every answer against the saved evidence.',
            generated_at: new Date().toISOString(), provider, model: selection.model,
            model_parameters: { ...selection.profile.options, [selection.profile.token_parameter]: selection.profile.max_output_tokens },
            fixture_sha256: hash(bytes), rubric: fixture.rubric, config, records
        }, null, 2) + '\n');
    } finally { await output.close(); }
    if (failed) process.exitCode = 1;
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
