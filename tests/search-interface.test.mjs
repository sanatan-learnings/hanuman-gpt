import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const html = readFileSync(new URL('../search.html', import.meta.url), 'utf8');
const controls = html.slice(html.indexOf('// Clear the query'), html.indexOf('function performSearch('));
const snippets = html.slice(html.indexOf('function searchSnippet('), html.indexOf('function escapeHtml('));

function fixture(lang = 'en') {
    const ids = ['searchVerses', 'searchBackground', 'searchDevanagari', 'searchTransliteration', 'searchTranslation', 'searchMeanings',
        'searchInput', 'clearSearch', 'resetFilters', 'filterToggle', 'activeFilterCount', 'activeFilterSummary', 'filterStatus'];
    const nodes = Object.fromEntries(ids.map(id => [id, { checked: true, hidden: false, value: '', style: {}, listeners: {},
        addEventListener(type, handler) { this.listeners[type] = handler; }, focus() { this.focused = true; } }]));
    const sources = [{ checked: true, value: 'chalisa', dataset: { kind: 'verse', name: 'Hanuman Chalisa' } },
        { checked: true, value: 'mahabharata', dataset: { kind: 'background', name: 'Mahabharata' } }];
    const checkboxes = [...ids.slice(0, 6).map(id => nodes[id]), ...sources];
    const queries = [];
    const context = vm.createContext({ getCurrentLanguage: () => lang,
        verseFieldIds: ids.slice(2, 6), enabledCollections: new Set(sources.map(s => s.value)), searchTimeout: null,
        clearTimeout() {}, performSearch: query => queries.push(query),
        escapeHtml: text => String(text).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;'),
        document: { getElementById: id => nodes[id], querySelectorAll: selector => selector === '.collection-filter' ? sources : checkboxes } });
    vm.runInContext(controls + '\n' + snippets, context);
    return { context, nodes, sources, queries };
}

test('default search has no active restrictions; content controls preserve source selections', () => {
    const { context, nodes, sources } = fixture();
    context.updateFilterState();
    assert.equal(nodes.filterStatus.hidden, true);
    assert.equal(nodes.activeFilterCount.hidden, true);
    nodes.searchVerses.checked = false;
    nodes.searchVerses.listeners.change();
    assert.equal(nodes.activeFilterSummary.textContent, 'Background stories only');
    assert.equal(nodes.activeFilterCount.textContent, ' (1)');
    assert.equal(sources[0].disabled, true); assert.equal(sources[0].checked, true);
    assert.equal(sources[1].disabled, false);
    nodes.searchBackground.checked = false; context.updateFilterState();
    assert.equal(nodes.activeFilterSummary.textContent, 'No content selected');
});

test('restrictions remain described and reset restores every filter without clearing the query', () => {
    for (const lang of ['en', 'hi']) {
        const { context, nodes, sources, queries } = fixture(lang);
        nodes.searchInput.value = 'Bhima'; nodes.searchBackground.checked = false;
        nodes.searchTranslation.checked = false; sources[0].checked = false;
        context.enabledCollections.delete('chalisa'); context.updateFilterState();
        assert.equal(nodes.filterStatus.hidden, false);
        assert.match(nodes.activeFilterSummary.textContent, /Hanuman Chalisa/);
        assert.equal(nodes.activeFilterCount.textContent, ' (3)');
        nodes.resetFilters.listeners.click();
        assert.equal(nodes.searchInput.value, 'Bhima'); assert.equal(queries.at(-1), 'Bhima');
        assert.equal(nodes.filterStatus.hidden, true); assert.equal(nodes.filterToggle.focused, true);
        assert.equal(sources.every(s => s.checked && !s.disabled), true);
        assert.equal(context.enabledCollections.size, 2);
    }
});

test('clear works after results have replaced the prompt and preserves restrictions', () => {
    const { nodes, queries } = fixture();
    nodes.searchInput.value = 'Bhima'; nodes.searchBackground.checked = false;
    nodes.clearSearch.listeners.click.call(nodes.clearSearch);
    assert.equal(nodes.searchInput.value, ''); assert.equal(queries.at(-1), '');
    assert.equal(nodes.searchBackground.checked, false); assert.equal(nodes.searchInput.focused, true);
});

test('compact snippets keep the match visible and highlighting treats punctuation as literal text', () => {
    const { context } = fixture();
    const long = 'prefix '.repeat(60) + 'Bhima' + ' ending'.repeat(60);
    const snippet = context.searchSnippet(long, 'bhima');
    assert.ok(snippet.includes('Bhima')); assert.ok(snippet.length <= 222);
    assert.equal(context.highlightQuery('axb a.b', 'a.b'), 'axb <mark class="highlight">a.b</mark>');
    for (const query of ['[', '(', '?', '\\', '${']) assert.ok(context.highlightQuery('Find ' + query, query).includes('<mark'));
    const escaped = context.highlightQuery('<script>Bhima</script>', 'Bhima');
    assert.ok(!escaped.includes('<script>')); assert.ok(escaped.includes('&lt;script&gt;'));
});
