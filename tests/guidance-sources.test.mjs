import test from 'node:test';
import assert from 'node:assert/strict';
import { sourceIdentity, verifiedSource, loadVerifiedSources, parseSourceSelection,
    parseGroundedAnswer, unavailableAnswer } from '../assets/js/guidance-sources.mjs';
import { buildSystemPrompt, buildRerankPrompt } from '../assets/js/chat-prompt.mjs';

const collections = {
    'hanuman-kavacham': { enabled: true, permalink_base: '/hanuman-kavacham/', name_en: 'Hanuman Kavacham', name_hi: 'हनुमान कवचम्' },
    'hanuman-stuti': { enabled: true, permalink_base: '/hanuman-stuti/', name_en: 'Hanuman Stuti', name_hi: 'हनुमान स्तुति' },
    'sundar-kaand': { enabled: true, permalink_base: '/sundar-kaand/', name_en: 'Sundar Kaand', name_hi: 'सुंदर कांड' },
    'hanuman-chalisa': { enabled: true, permalink_base: '/chalisa/', name_en: 'Hanuman Chalisa', name_hi: 'हनुमान चालीसा' }
};
const verse = { collection: 'hanuman-kavacham', url: '/hanuman-kavacham/shloka-04/',
    title: 'Verse 5', verse_number: 5, metadata: { literal_translation: 'Stale index text' } };
const record = { schema_version: '1.0', type: 'verse', id: 'hanuman-kavacham/shloka-04',
    collection: 'hanuman-kavacham', language: 'en', canonical_url: 'https://hanumanji.ai/hanuman-kavacham/shloka-04/',
    source: { text: 'अभयं वरदं दोर्भ्यां कलये मारुतात्मजम् ॥ 4', printed_reference: '4' },
    content: { literal_translation: 'I contemplate the son of the Wind, who grants fearlessness and boons.' },
    provenance: { content_sha256: 'fixture' } };
const source = verifiedSource(verse, record, collections, 'en');
const valid = { source_ids: [source.id], reflection: 'What small step could help you face a difficult situation?',
    practices: ['Ask someone you trust for support.'], uncertainty: '' };

test('canonical citation uses published metadata, never retrieval order or a generated title', () => {
    assert.equal(source.label, 'Hanuman Kavacham · Shloka 4');
    assert.equal(source.quote, record.content.literal_translation);
    assert.notEqual(source.quote, verse.metadata.literal_translation);
    assert.equal(source.url, '/hanuman-kavacham/shloka-04/');
    const hi = verifiedSource(verse, { ...record, language: 'hi', content: { literal_translation: 'अभय और वर देने वाले।' } }, collections, 'hi');
    assert.equal(hi.label, 'हनुमान कवचम् · श्लोक 4');
});

test('missing printed references are identified as entries rather than global or retrieval numbers', () => {
    const v = { collection: 'sundar-kaand', url: '/sundar-kaand/chaupai-29/' };
    const r = { ...record, id: 'sundar-kaand/chaupai-29', collection: 'sundar-kaand', position: 34,
        canonical_url: 'https://hanumanji.ai/sundar-kaand/chaupai-29/', source: { ...record.source, printed_reference: null } };
    assert.equal(verifiedSource(v, r, collections, 'en').label, 'Sundar Kaand · Chaupai entry 29');
});

test('source paths, record identity, language, URLs and required text are verified', () => {
    for (const change of [{ id: 'hanuman-kavacham/shloka-05' }, { language: 'hi' },
        { canonical_url: 'javascript:alert(1)' }, { collection: 'hanuman-stuti' },
        { content: { literal_translation: '' } }, { source: {} }]) {
        assert.throws(() => verifiedSource(verse, { ...record, ...change }, collections, 'en'));
    }
    assert.throws(() => sourceIdentity({ ...verse, url: 'https://example.org/hanuman-kavacham/shloka-04/' }, collections));
    assert.throws(() => sourceIdentity({ ...verse, collection: 'hanuman-stuti' }, collections));
    assert.throws(() => sourceIdentity(verse, { 'hanuman-kavacham': { ...collections['hanuman-kavacham'], enabled: false } }));
});

test('new registered collections work without a hard-coded collection-to-citation map', () => {
    const registry = { newtext: { enabled: true, permalink_base: '/newtext/', name_en: 'New text', name_hi: 'नया पाठ' } };
    const v = { collection: 'newtext', url: '/newtext/shloka-01/' };
    const r = { ...record, id: 'newtext/shloka-01', collection: 'newtext', canonical_url: 'https://hanumanji.ai/newtext/shloka-01/',
        source: { ...record.source, printed_reference: '१' } };
    assert.equal(verifiedSource(v, r, registry, 'en').label, 'New text · Shloka 1');
});

test('source loading caches successes, deduplicates entries and retries failed records on a later query', async () => {
    const second = { ...verse, url: '/hanuman-kavacham/shloka-05/' }, cache = new Map();
    let calls = 0;
    const fetchRecord = async path => { calls++; if (path.includes('shloka-05')) throw Error('Unavailable'); return record; };
    const first = await loadVerifiedSources([verse, verse, second], collections, 'en', fetchRecord, cache);
    assert.equal(calls, 2); assert.equal(first.sources.length, 1); assert.deepEqual(first.failed, ['hanuman-kavacham/shloka-05']);
    await loadVerifiedSources([verse, second], collections, 'en', fetchRecord, cache);
    assert.equal(calls, 3);
});

test('reranking accepts only a bounded unique list of supplied canonical IDs', () => {
    assert.deepEqual(parseSourceSelection(JSON.stringify({ source_ids: [source.id] }), [source], 6), [source]);
    assert.deepEqual(parseSourceSelection('{"source_ids":[]}', [source], 6), []);
    for (const value of [{ source_ids: ['verse-5'] }, { source_ids: [source.id, source.id] },
        { source_ids: [source.id], reason: 'extra field' }, { source_ids: 'not an array' }]) {
        assert.throws(() => parseSourceSelection(JSON.stringify(value), [source], 6));
    }
    assert.throws(() => parseSourceSelection(JSON.stringify({ source_ids: [source.id] }), [source], 0));
});

test('answer validation allows supported reflection and explicit insufficient-evidence responses', () => {
    assert.deepEqual(parseGroundedAnswer(JSON.stringify(valid), [source]), valid);
    assert.deepEqual(parseGroundedAnswer(JSON.stringify(unavailableAnswer('hi')), [source]), unavailableAnswer('hi'));
    assert.deepEqual(parseGroundedAnswer('```json\n' + JSON.stringify(valid) + '\n```', [source]), valid);
});

test('unknown citations, duplicate references, model-written reference sections and raw markup fail closed', () => {
    for (const value of [{ ...valid, source_ids: ['hanuman-kavacham/shloka-05'] },
        { ...valid, source_ids: [source.id, source.id] }, { ...valid, references: ['Verse 5'] },
        { ...valid, reflection: 'Verse 5 tells you to act.' }, { ...valid, reflection: '<script>alert(1)</script>' },
        { ...valid, reflection: 'Read https://example.org' }, { ...valid, source_ids: [] }]) {
        assert.throws(() => parseGroundedAnswer(JSON.stringify(value), [source]));
    }
});

test('known fear-related unsupported claims are rejected rather than displayed as meaning', () => {
    for (const reflection of ['Fearlessness is your birthright.', 'Align with divine consciousness.',
        'Fear is distrust in God.', 'Fear means a lack of faith.', 'डर ईश्वर के प्रति अविश्वास है।']) {
        assert.throws(() => parseGroundedAnswer(JSON.stringify({ ...valid, reflection }), [source]));
    }
});

test('all supported meter, entry-label and canonical-ID references are blocked in prose', () => {
    const meters = ['Chaupai', 'Doha', 'Shloka', 'Pada', 'Chhanda', 'Soratha',
        'Chhappay', 'Jhulna', 'Ghanakshari', 'Savaiya', 'चौपाई', 'दोहा', 'श्लोक',
        'पद', 'छंद', 'सोरठा', 'छप्पय', 'झूलना', 'घनाक्षरी', 'सवैया'];
    const references = meters.flatMap(meter => [`${meter} 99`, `${meter} entry 99`, `${meter} प्रविष्टि ९९`]);
    references.push('hanuman-bahuk/ghanakshari-99', 'Chaupai entry 99',
        'hanuman-chalisa/doha-opening', 'future-text/newmeter-99');
    for (const reference of references) {
        for (const field of ['reflection', 'practices', 'uncertainty']) {
            const value = { ...valid, [field]: field === 'practices' ? [`Read ${reference}.`] : `Read ${reference}.` };
            assert.throws(() => parseGroundedAnswer(JSON.stringify(value), [source]), `${field}: ${reference}`);
        }
    }
    assert.doesNotThrow(() => parseGroundedAnswer(JSON.stringify({ ...valid,
        reflection: 'The prayer invites reflection. Try one small step today.' }), [source]));
});

test('both prompts use stable IDs without ordinal Verse 1 labels or a model-written reference block', () => {
    const prompt = buildSystemPrompt([source], 'en'), rank = buildRerankPrompt([source], 'hi', 6);
    assert.ok(prompt.includes(source.id)); assert.ok(prompt.includes(source.quote));
    assert.doesNotMatch(prompt, /^Verse 1:/m); assert.match(prompt, /Do NOT add a references section/);
    assert.ok(rank.includes(source.id)); assert.match(rank, /at most 6 IDs/);
});


test('answer length is bounded across reflection, practices and uncertainty in both languages', () => {
    for (const word of ['courage', 'साहस']) {
        const answer = { ...valid, reflection: Array(100).fill(word).join(' '),
            practices: [Array(40).fill(word).join(' ')], uncertainty: Array(10).fill(word).join(' ') };
        assert.doesNotThrow(() => parseGroundedAnswer(JSON.stringify(answer), [source]));
        assert.throws(() => parseGroundedAnswer(JSON.stringify({ ...answer, uncertainty: answer.uncertainty + ' ' + word }), [source]),
            error => error.code === 'answer_length' && error.wordCount === 151);
    }
});

test('neutral fallback follows Roman Hindi cues without changing ordinary English or Hindi', () => {
    const roman = unavailableAnswer('en', 'Mujhe darr hai, kya karun?');
    assert.match(roman.uncertainty, /Diye gaye/);
    assert.deepEqual(roman.source_ids, []);
    assert.doesNotThrow(() => parseGroundedAnswer(JSON.stringify(roman), []));
    assert.equal(unavailableAnswer('en', 'What is the main idea?').uncertainty, unavailableAnswer('en').uncertainty);
    assert.equal(unavailableAnswer('hi', 'मैं क्या करूँ?').uncertainty, unavailableAnswer('hi').uncertainty);
    assert.match(unavailableAnswer('en', 'Please use Hinglish').uncertainty, /Diye gaye/);
});


test('neutral fallback prioritizes explicit language requests and ignores mere register mentions', () => {
    const english = unavailableAnswer('en'), hindi = unavailableAnswer('hi');
    for (const query of [
        'Please answer in English, not Hinglish.',
        'Mujhe darr hai. Please reply in English.',
        'What is Hinglish?',
        'What does Roman Hindi mean?',
        'Mujhe darr hai. Do not use Hinglish.',
        "Mujhe darr hai. Don't reply in Hinglish.",
        'Please avoid Hinglish.',
        'What is the main difference between devotion and mere habit?'
    ]) assert.deepEqual(unavailableAnswer('en', query), english, query);
    assert.deepEqual(unavailableAnswer('hi', 'Mujhe darr hai. Please reply in English.'), english);
    assert.deepEqual(unavailableAnswer('en', 'Please answer in Hindi, not Hinglish.'), hindi);
    for (const query of ['Please use Hinglish.', 'Please reply in Roman Hindi.', 'Main kya karun?']) {
        assert.match(unavailableAnswer('en', query).uncertainty, /Diye gaye/, query);
    }
});
