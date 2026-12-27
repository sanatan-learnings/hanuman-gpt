import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import chatProviders from '../_data/chat-providers.json' with { type: 'json' };
import { legacySelection, legacyKeywordRanking, compareSelection } from '../scripts/evaluate-guidance-retrieval.mjs';
import { normalizeRetrievalConfig, rankKeywordVerses } from '../assets/js/guidance-retrieval.mjs';

test('the recorded baseline reproduces legacy collection rotation independently of the new selection', () => {
    const rows = [
        { collection: 'chalisa', url: '/chalisa/a/', similarity: 0.9 },
        { collection: 'chalisa', url: '/chalisa/b/', similarity: 0.88 },
        { collection: 'stuti', url: '/stuti/c/', similarity: 0.7 },
        { collection: 'kavacham', url: '/kavacham/d/', similarity: 0.65 }
    ];
    assert.deepEqual(legacySelection(rows, 3).map(v => v.url), ['/chalisa/a/', '/stuti/c/', '/kavacham/d/']);
    const result = compareSelection(rows, normalizeRetrievalConfig(), { id: 'public', language: 'en',
        query: 'Public test', relevant_ids: ['chalisa/b'] });
    assert.equal(result.legacy_three.some(v => v.id === 'chalisa/b'), false);
    assert.equal(result.selected.some(v => v.id === 'chalisa/b'), true);
    assert.equal(result.candidates.find(v => v.id === 'chalisa/b').selected, true);
    assert.equal('embedding' in result.candidates[0], false);
});

test('keyword comparison uses legacy raw substring scores, including its unrelated fallback', () => {
    const rows = [{ title: 'Fear', collection: 'one', url: '/one/a/', metadata: {} },
        { title: 'Other', collection: 'two', url: '/two/b/', metadata: {} }];
    const item = { id: 'public', language: 'en', query: 'How do I overcome fear?', relevant_ids: [] };
    const old = legacyKeywordRanking(rows, item.query);
    assert.equal(old[0].similarity, 0); // The old matcher included the question mark in "fear?".
    const result = compareSelection(rankKeywordVerses(rows, item.query), normalizeRetrievalConfig(), item, 'keyword', old);
    assert.equal(result.legacy_three.length, 2);
    assert.equal(result.selected.length, 1);
    assert.equal(result.selected[0].id, 'one/a');
});

test('grounding evaluation requires an explicit report and never falls back to checked-in results', () => {
    const dir = mkdtempSync(join(tmpdir(), 'hanuman-grounding-eval-'));
    try {
        const output = join(dir, 'output.json');
        const result = spawnSync(process.execPath, ['scripts/evaluate-guidance-grounding.mjs', '--output', output],
            { cwd: new URL('..', import.meta.url), encoding: 'utf8' });
        assert.equal(result.status, 1);
        assert.match(result.stderr, /Provide --candidates REPORT.json/);
        assert.equal(existsSync(output), false);
    } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('grounding evaluation uses an external report and the application chat default with mocked inference', () => {
    const dir = mkdtempSync(join(tmpdir(), 'hanuman-grounding-eval-'));
    try {
        const defaults = readFileSync(new URL('../_data/chat.yml', import.meta.url), 'utf8');
        const provider = defaults.match(/^active_provider:\s*(\S+)/m)[1];
        const model = defaults.match(/^active_model:\s*(\S+)/m)[1];
        const fixture = readFileSync(new URL('./fixtures/guidance-retrieval.json', import.meta.url));
        const question = JSON.parse(fixture).cases.find(item => item.id === 'fear-en');
        const id = 'hanuman-chalisa/chaupai-22';
        const reportPath = join(dir, 'candidates.json'), output = join(dir, 'answer.json');
        mkdirSync(join(dir, 'guidance'), { recursive: true });
        mkdirSync(join(dir, 'content/v1/en/verses/hanuman-chalisa'), { recursive: true });
        writeFileSync(join(dir, 'guidance/index.html'),
            'window.GUIDANCE_COLLECTIONS = ' + JSON.stringify({ 'hanuman-chalisa': {
                enabled: true, permalink_base: '/chalisa/', name_en: 'Hanuman Chalisa' } }) + ';\n'
            + 'window.GUIDANCE_CONFIG = ' + JSON.stringify({ rerank_enabled: true,
                min_semantic_similarity: 0.2, context_verse_limit: 6 }) + ';');
        writeFileSync(join(dir, 'content/v1/en/verses', id + '.json'), JSON.stringify({
            schema_version: '1.0', type: 'verse', id, collection: 'hanuman-chalisa', language: 'en',
            canonical_url: 'https://hanumanji.ai/chalisa/chaupai-22/',
            source: { text: 'स्रोत', printed_reference: '22' },
            content: { literal_translation: 'A published fixture translation.' }
        }));
        writeFileSync(reportPath, JSON.stringify({ fixture_sha256: createHash('sha256').update(fixture).digest('hex'),
            results: [{ case: question.id, language: question.language, query: question.query, method: 'semantic',
                candidates: [{ id, url: '/chalisa/chaupai-22/', score: 0.8 }] }] }));
        const mock = `globalThis.fetch = async (url, options) => {
            if (url !== ${JSON.stringify(chatProviders[provider].base_url + '/chat/completions')}) throw Error('Unexpected provider');
            const body = JSON.parse(options.body);
            if (body.model !== ${JSON.stringify(model)}) throw Error('Unexpected model');
            const content = body.messages[0].content.includes('Candidate source passages:')
                ? {source_ids:[${JSON.stringify(id)}]}
                : {source_ids:[${JSON.stringify(id)}],reflection:'Consider one small step.',practices:[],uncertainty:''};
            return Response.json({choices:[{message:{content:JSON.stringify(content)},finish_reason:'stop'}]});
        };`;
        const result = spawnSync(process.execPath, ['--import', 'data:text/javascript,' + encodeURIComponent(mock),
            'scripts/evaluate-guidance-grounding.mjs', '--site', dir, '--candidates', reportPath,
            '--case', 'fear-en', '--output', output], { cwd: new URL('..', import.meta.url), encoding: 'utf8',
            env: { ...process.env, OPENAI_API_KEY: 'synthetic-key', NVIDIA_API_KEY: 'synthetic-key' } });
        assert.equal(result.status, 0, result.stderr);
        const report = JSON.parse(readFileSync(output, 'utf8'));
        assert.equal(report.provider, provider); assert.equal(report.model, model);
        assert.equal(report.records[0].status, 'valid_contract');
        assert.deepEqual(report.records[0].answer.source_ids, [id]);
        assert.equal(report.records[0].stages.length, 2);
        assert.equal(report.records[0].sources[0].quote, 'A published fixture translation.');
        assert.doesNotMatch(JSON.stringify(report), /synthetic-key/);
    } finally { rmSync(dir, { recursive: true, force: true }); }
});
