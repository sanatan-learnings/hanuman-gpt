import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mergeBackgroundIndex } from '../assets/js/background-index.mjs';
import { sourceIdentity, candidateFromSourceId, verifiedSource, loadVerifiedSources, parseGroundedAnswer } from '../assets/js/guidance-sources.mjs';
import { retrieveSemanticVerses, retrieveKeywordVerses } from '../assets/js/guidance-retrieval.mjs';
import { buildSystemPrompt } from '../assets/js/chat-prompt.mjs';
const key = 'mahabharata-vana-parva-hanuman';
const vectors = JSON.parse(readFileSync(new URL(`../data/embeddings/puranic/${key}.json`, import.meta.url)));
const hf = JSON.parse(readFileSync(new URL(`../data/embeddings/puranic/${key}-huggingface.json`, import.meta.url)));
const collections = { [key]: { enabled: true, source_kind: 'background', permalink_base: `/background/${key}/`, episode_ids: vectors.episodes.map(e => e.id) } };
const entries = vectors.episodes.map(e => ({ collection: key, url: `/background/${key}/${e.id}/`, title_en: e.id,
    title_hi: e.id, story_en: 'Hanuman Ji and Bhima learn humility', story_hi: 'हनुमान जी भीम को विनम्रता सिखाते हैं', original_en: 'I ask thee as a disciple' }));
const bundle = { entries, embeddings: [{ provider: 'openai', model: vectors.model, dimensions: 1536, episodes: vectors.episodes },
    { provider: 'huggingface', model: hf.model, dimensions: 768, episodes: hf.episodes }] };
const selection = { provider: 'openai', model: vectors.model, profile: { dimensions: 1536 } };
const target = () => ({ verses: { en: [], hi: [] } });
const candidate = entries[1];
const identity = sourceIdentity(candidate, collections);
const record = { schema_version: '1.0', id: identity.id, type: 'background', collection: key, language: 'en',
    canonical_url: `https://hanumanji.ai${candidate.url}`, label: 'Mahabharata · Ganguli §146', summary: 'Bhima learns humility.',
    original_excerpt: 'I ask thee as a disciple', source_url: 'https://sacred-texts.com/hin/m03/m03146.htm', source_sha256: vectors.source_sha256 };

test('each selected provider uses its own vectors and both languages enter retrieval', () => {
    for (const profile of bundle.embeddings) {
        const config = { provider: profile.provider, model: profile.model, profile: { dimensions: profile.dimensions } };
        const data = mergeBackgroundIndex(target(), bundle, config, collections);
        assert.equal(data.verses.en.length, 9); assert.equal(data.verses.hi.length, 9);
        assert.equal(data.verses.hi[1].embedding.length, profile.dimensions);
        assert.equal(retrieveSemanticVerses(data.verses.en, profile.episodes[1].embedding).candidates[0].id, identity.id);
        assert.ok(retrieveKeywordVerses(data.verses.hi, 'विनम्रता').candidates.length);
    }
});

test('missing, stale-space, malformed or unregistered background vectors fail before mutation', () => {
    for (const alter of [b => b.embeddings.splice(0, 1), b => b.embeddings[0].episodes.pop(),
        b => b.embeddings[0].episodes[0].embedding.pop(), b => b.entries[0].url = '/background/unknown/story/']) {
        const data = target(), bad = structuredClone(bundle); alter(bad);
        assert.throws(() => mergeBackgroundIndex(data, bad, selection, collections));
        assert.equal(data.verses.en.length, 0);
    }
});

test('background records have separate identities and summaries, and follow-ups rebuild only registered paths', async () => {
    assert.equal(identity.id, `background/${key}/bhima-tail-and-humility`);
    assert.equal(candidateFromSourceId(identity.id, collections).url, candidate.url);
    assert.equal(candidateFromSourceId(`background/${key}/../../secrets`, collections), null);
    assert.equal(candidateFromSourceId(`background/${key}/invented-story`, collections), null);
    let requested;
    const loaded = await loadVerifiedSources([candidate], collections, 'en', async path => { requested = path; return record; });
    assert.equal(requested, `/assets/data/background/en/${key}/bhima-tail-and-humility.json`);
    assert.equal(loaded.sources[0].kind, 'background');
    assert.equal(loaded.sources[0].quote, record.summary);
    assert.equal(loaded.sources[0].evidence, record.original_excerpt);
    assert.match(buildSystemPrompt(loaded.sources, 'hi'), /editorial paraphrases/);
    for (const bad of [{ language: 'hi' }, { type: 'verse' }, { summary: '' }, { source_sha256: '' },
        { canonical_url: 'https://hanumanji.ai/background/wrong/' }, { source_url: 'javascript:bad' }])
        assert.throws(() => verifiedSource(candidate, { ...record, ...bad }, collections, 'en'));
    const answer = { source_ids: [identity.id], reflection: 'You can learn from his humility.', practices: [], uncertainty: '' };
    assert.deepEqual(parseGroundedAnswer(JSON.stringify(answer), loaded.sources), answer);
    assert.throws(() => parseGroundedAnswer(JSON.stringify({ ...answer, reflection: `Read ${identity.id}` }), loaded.sources));
});
