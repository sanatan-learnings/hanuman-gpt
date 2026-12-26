import test from 'node:test';
import assert from 'node:assert/strict';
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
