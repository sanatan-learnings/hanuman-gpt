import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { parseReadingHistory, resolveReading, initReadingHistory } from '../assets/js/reading-history.js';
import { dailyReflectionIndex } from '../assets/js/home-teachings.js';

const entry = { path: '/preview/chalisa/verse-01/', title_en: 'A verse', title_hi: 'एक पद', context_en: 'Chalisa' };
const manifest = { version: 1, readings: { [entry.path]: entry } };

test('reading history resumes only a currently published manifest entry, preserving language and safe anchors', () => {
    const saved = parseReadingHistory(JSON.stringify({ path: entry.path, lang: 'hi', hash: '#original-text', title: '<img onerror=bad()>' }));
    assert.equal(resolveReading(saved, manifest).href, entry.path + '?lang=hi#original-text');
    assert.equal(resolveReading(saved, manifest).entry.title_en, 'A verse');
    assert.equal(resolveReading(saved, { version: 1, readings: {} }), null);
    assert.equal(resolveReading(saved, { ...manifest, version: 2 }), null);
    for (const path of ['https://evil.test/', '//evil.test/', '/\\evil.test/', '/x?redirect=evil', '/x#fragment']) {
        assert.equal(parseReadingHistory(JSON.stringify({ path, lang: 'en' })), null);
    }
    assert.equal(parseReadingHistory('invalid'), null);
    assert.equal(parseReadingHistory('null'), null);
    assert.equal(parseReadingHistory(JSON.stringify({ path: entry.path, lang: 'fr' })), null);
    assert.equal(parseReadingHistory(JSON.stringify({ path: entry.path, lang: 'en', hash: '#<script>' })).hash, '');
});

test('English-only chapters resume in English from a Hindi homepage', () => {
    const chapter = { ...entry, english_only: true };
    assert.equal(resolveReading({ path: entry.path, lang: 'hi', hash: '' }, { version: 1, readings: { [entry.path]: chapter } }).lang, 'en');
});

test('blocked storage never interrupts a reading page or homepage', async () => {
    const win = { get localStorage() { throw new Error('blocked'); } };
    await assert.doesNotReject(initReadingHistory({}, win));
    await assert.doesNotReject(initReadingHistory({ querySelector: () => null }, { localStorage: { getItem() { throw new Error('blocked'); } } }));
});

test('reading visits are recorded without titles; Hindi chapter notices do not replace history', async () => {
    const saved = [];
    const doc = { querySelector: () => ({ textContent: JSON.stringify(entry) }) };
    const storage = { getItem: () => 'hi', setItem: (...args) => saved.push(args) };
    await initReadingHistory(doc, { addEventListener() {}, localStorage: storage, location: { href: 'https://example.test' + entry.path, hash: '#word-meanings' } });
    assert.equal(saved.length, 1);
    assert.deepEqual(JSON.parse(saved[0][1]), { path: entry.path, lang: 'hi', hash: '#word-meanings' });
    await initReadingHistory({ querySelector: () => ({ textContent: JSON.stringify({ ...entry, english_only: true }) }) }, { addEventListener() {}, localStorage: storage, location: { href: 'https://example.test/learn/?lang=hi' } });
    assert.equal(saved.length, 1);
});

test('in-page navigation saves the latest fragment and tolerates later storage failures', async () => {
    const listeners = new Map();
    let saved, blocked = false;
    const win = {
        location: { href: 'https://example.test' + entry.path + '?lang=hi', hash: '' },
        localStorage: {
            getItem: () => null,
            setItem(key, value) { if (blocked) throw new Error('quota exceeded'); saved = value; }
        },
        addEventListener: (event, listener) => listeners.set(event, listener)
    };
    await initReadingHistory({ querySelector: () => ({ textContent: JSON.stringify(entry) }) }, win);
    assert.equal(parseReadingHistory(saved).hash, '');
    win.location.hash = '#word-meanings';
    listeners.get('hashchange')();
    assert.equal(resolveReading(parseReadingHistory(saved), manifest).href, entry.path + '?lang=hi#word-meanings');
    blocked = true;
    win.location.hash = '#interpretive-meaning';
    assert.doesNotThrow(() => listeners.get('hashchange')());
    assert.equal(parseReadingHistory(saved).hash, '#word-meanings');
    blocked = false;
    win.location.hash = '';
    listeners.get('hashchange')();
    assert.equal(parseReadingHistory(saved).hash, '');
});

test('a first-time homepage visit makes no reading-manifest request', async () => {
    const container = {};
    await initReadingHistory({ querySelector: selector => selector === '[data-continue-reading]' ? container : null }, {
        localStorage: { getItem: () => null }, fetch() { assert.fail('No history should mean no request'); }
    });
});

test('daily reflection is stable within a local day, changes on adjacent days and crosses DST and year boundaries', () => {
    for (const [first, next] of [[new Date(2026, 2, 7), new Date(2026, 2, 8)], [new Date(2026, 10, 1), new Date(2026, 10, 2)], [new Date(2026, 11, 31), new Date(2027, 0, 1)]]) {
        assert.equal(dailyReflectionIndex(next, 5), (dailyReflectionIndex(first, 5) + 1) % 5);
        const evening = new Date(first); evening.setHours(23, 59);
        assert.equal(dailyReflectionIndex(evening, 5), dailyReflectionIndex(first, 5));
    }
    assert.equal(dailyReflectionIndex(new Date(), 0), 0);
    assert.equal(dailyReflectionIndex(new Date(), 1), 0);
});

test('language selection and navigation work with disabled browser storage', async () => {
    const source = await readFile(new URL('../assets/js/language.js', import.meta.url), 'utf8');
    const context = vm.createContext({ URL, URLSearchParams,
        localStorage: { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } },
        document: { addEventListener() {}, querySelectorAll() { return []; }, getElementById() { return null; } },
        window: { location: { href: 'https://example.test/?lang=hi', search: '?lang=hi' } }
    });
    vm.runInContext(source, context);
    assert.equal(context.getCurrentLanguage(), 'hi');
    assert.doesNotThrow(() => context.initLanguage());
    context.switchLanguage('en');
    assert.equal(context.window.location.href, 'https://example.test/?lang=en');
    context.window.location.search = '';
    assert.equal(context.getCurrentLanguage(), 'en');
});

test('reference deep links preserve the selected language, fragment and other query parameters', async () => {
    const source = await readFile(new URL('../assets/js/language.js', import.meta.url), 'utf8');
    const links = [
        { href: '/sources/#hanuman-stuti' },
        { href: '/preview/sources/?lang=en&view=all#background' },
        { href: '/learn/intro/?lang=hi#sources', fixed: 'en' },
        { href: '../sources/?view=all&lang=en#learn-references' }
    ].map(values => ({
        ...values,
        getAttribute(name) { return name === 'href' ? this.href : name === 'data-fixed-lang' ? this.fixed : null; },
        setAttribute(name, value) { this[name] = value; }
    }));
    const context = vm.createContext({ URL, URLSearchParams,
        window: { location: { search: '?lang=hi' } },
        document: { addEventListener() {}, querySelectorAll() { return links; } }
    });
    vm.runInContext(source, context);
    context.updateNavigationLinks();
    assert.deepEqual(links.map(link => link.href), [
        '/sources/?lang=hi#hanuman-stuti',
        '/preview/sources/?lang=hi&view=all#background',
        '/learn/intro/?lang=en#sources',
        '../sources/?view=all&lang=hi#learn-references'
    ]);
    context.updateNavigationLinks();
    assert.equal(links[0].href, '/sources/?lang=hi#hanuman-stuti');
});

test('the reflection card shows one daily thought without requiring browsing controls', async () => {
    let initialize;
    const thoughts = Array.from({ length: 7 }, () => ({ hidden: false }));
    const card = { querySelectorAll() { return thoughts; } };
    const source = (await readFile(new URL('../assets/js/home-teachings.js', import.meta.url), 'utf8')).replace(/^export /gm, '');
    const context = vm.createContext({ document: { addEventListener(type, callback) { initialize = callback; }, querySelectorAll() { return [card]; } } });
    vm.runInContext(source, context);
    initialize();
    assert.equal(thoughts.filter(thought => !thought.hidden).length, 1);
    const selected = thoughts.findIndex(thought => !thought.hidden);
    initialize();
    assert.equal(thoughts.findIndex(thought => !thought.hidden), selected);
});
