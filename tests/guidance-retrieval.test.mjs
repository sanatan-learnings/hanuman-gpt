import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeRetrievalConfig, cosineSimilarity, rankSemanticVerses, rankKeywordVerses,
    selectPassages, retrieveSemanticVerses, retrieveKeywordVerses } from '../assets/js/guidance-retrieval.mjs';

const verse = (id, collection, similarity, devanagari = '') => ({
    title: id, collection, url: `/${collection}/${id}/`, similarity,
    metadata: { devanagari, literal_translation: '' }
});

test('configuration bounds malformed values and honors a smaller candidate pool', () => {
    assert.equal(normalizeRetrievalConfig().context_verse_limit, 6);
    for (const input of [null, false, { context_verse_limit: '20', candidate_pool_size: -1,
        relative_score_floor: NaN, collection_diversity_bonus: 10 }]) {
        assert.deepEqual(normalizeRetrievalConfig(input), normalizeRetrievalConfig());
    }
    const settings = normalizeRetrievalConfig({ candidate_pool_size: 2, context_verse_limit: 8,
        collection_diversity_bonus: 0 });
    assert.equal(settings.context_verse_limit, 2);
    assert.equal(settings.collection_diversity_bonus, 0);
});

test('six strong results can come from one collection; there are no reserved slots', () => {
    const ranked = Array.from({ length: 10 }, (_, i) => verse(`v${i}`, 'chalisa', 0.95 - i * 0.01));
    ranked.push(verse('weak', 'other', 0.4));
    const { selected } = selectPassages(ranked);
    assert.equal(selected.length, 6);
    assert.deepEqual(selected.map(v => v.title), ['v0', 'v1', 'v2', 'v3', 'v4', 'v5']);
});

test('a weaker other collection cannot displace a substantially stronger Chalisa match', () => {
    const rows = [verse('a', 'chalisa', 0.9), verse('b', 'chalisa', 0.88), verse('c', 'other', 0.65)];
    assert.deepEqual(selectPassages(rows, { context_verse_limit: 2 }).selected.map(v => v.title), ['a', 'b']);
});

test('the diversity bonus affects close matches only and can be disabled', () => {
    const rows = [verse('a', 'chalisa', 0.9), verse('b', 'chalisa', 0.89), verse('c', 'stuti', 0.885)];
    assert.deepEqual(selectPassages(rows, { context_verse_limit: 2 }).selected.map(v => v.title), ['a', 'c']);
    assert.deepEqual(selectPassages(rows, { context_verse_limit: 2, collection_diversity_bonus: 0 }).selected.map(v => v.title), ['a', 'b']);
});

test('score floors allow fewer results rather than filling slots with weak passages', () => {
    const rows = [verse('a', 'one', 0.8), verse('b', 'one', 0.6), verse('c', 'two', 0.55)];
    assert.deepEqual(selectPassages(rows).selected.map(v => v.title), ['a', 'b']);
    assert.equal(selectPassages([verse('low', 'one', 0.1)]).selected.length, 0);
    assert.equal(selectPassages([verse('zero', 'one', 0), verse('bad', 'two', NaN)]).selected.length, 0);
});

test('deduplicate URLs and repeated Sanskrit before applying the candidate-pool limit', () => {
    const rows = [verse('a', 'one', 0.9, 'जय राम ॥ १'),
        verse('duplicate-text', 'two', 0.89, 'जय राम । 2'),
        { ...verse('duplicate-url', 'one', 0.88), url: '/one/a/?lang=hi#text' },
        verse('b', 'one', 0.87, 'जय हनुमान ॥ ३'), verse('c', 'two', 0.86)];
    const { candidates, selected } = selectPassages(rows, { candidate_pool_size: 2 });
    assert.deepEqual(candidates.map(v => v.title), ['a', 'b']);
    assert.deepEqual(selected.map(v => v.title), ['a', 'b']);
});

test('selection does not mutate input arrays, metadata or vectors', () => {
    const rows = [verse('b', 'one', 0.8), verse('a', 'two', 0.9)];
    const before = structuredClone(rows);
    selectPassages(rows);
    assert.deepEqual(rows, before);
});

test('semantic ranking uses actual vectors, rejects invalid dimensions and handles zero norms', () => {
    const rows = [ { ...verse('a', 'one'), embedding: [0, 1] }, { ...verse('b', 'two'), embedding: [1, 0] } ];
    assert.equal(rankSemanticVerses(rows, [1, 0])[0].title, 'b');
    assert.equal(retrieveSemanticVerses(rows, [1, 0]).selected.length, 1);
    assert.equal(cosineSimilarity([0, 0], [1, 0]), 0);
    assert.throws(() => rankSemanticVerses(rows, [1]), /dimensions/);
    assert.throws(() => cosineSimilarity([NaN], [1]), /Non-finite/);
});

test('keyword fallback handles punctuation and English/Hindi stopwords with positive matches only', () => {
    const rows = [{ ...verse('Courage through fear', 'one'), metadata: { literal_translation: 'Act despite fear.' } }];
    assert.equal(retrieveKeywordVerses(rows, 'HOW do I overcome FEAR?').selected.length, 1);
    const hindi = [{ ...verse('साहस', 'one'), metadata: { literal_translation: 'डर के समय सहारा।' } }];
    assert.equal(retrieveKeywordVerses(hindi, 'मैं डर को कैसे दूर करूँ?').selected.length, 1);
    assert.equal(rankKeywordVerses(rows, 'How do I?').length, 0);
    assert.equal(retrieveKeywordVerses(rows, 'dishwasher pump').selected.length, 0);
});
