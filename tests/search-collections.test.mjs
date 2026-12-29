import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../search.html', import.meta.url), 'utf8');
const search = source.slice(source.indexOf('function searchVerses('), source.indexOf('function displayResults('));
const collection = 'panchmukhi-hanuman-kavacham';
function fixture(lang = 'en') {
    const context = vm.createContext({
        getCurrentLanguage: () => lang,
        enabledCollections: new Set([collection]),
        versesData: [{ collection, collection_name_en: 'Panchmukhi Hanuman Kavacham',
            collection_name_hi: 'पंचमुखी हनुमान कवचम्', collection_aliases: ['Panchmukhi Kavach Stotra', 'पंचमुखी कवच स्तोत्र'],
            devanagari: 'नरसिंह', word_meanings: [] },
            { collection: 'hanuman-kavacham', collection_name_en: 'Hanuman Kavacham', word_meanings: [] }]
    });
    vm.runInContext(search, context);
    return context;
}

test('alternate names find only the matching enabled collection in English and Hindi', () => {
    for (const [lang, query] of [['en', 'panchmukhi kavach stotra'], ['hi', 'पंचमुखी कवच स्तोत्र']]) {
        const ctx = fixture(lang);
        const results = ctx.searchVerses(query, {});
        assert.equal(results.length, 1);
        assert.equal(results[0].verse.collection, collection);
        assert.equal(results[0].matches[0].type, lang === 'hi' ? 'संग्रह' : 'Collection');
        ctx.enabledCollections.clear();
        assert.equal(ctx.searchVerses(query, {}).length, 0);
    }
});

test('source-text search remains available without aliases and ignores malformed alias fields', () => {
    const ctx = fixture();
    ctx.versesData[0].collection_aliases = null;
    assert.equal(ctx.searchVerses('नरसिंह', { devanagari: true }).length, 1);
    assert.equal(ctx.searchVerses('unrelated', {}).length, 0);
});
