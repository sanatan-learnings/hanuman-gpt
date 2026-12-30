import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import config from '../_data/chalisa-learning.json' with { type: 'json' };
import { rewriteLearningLink, adaptChapter, importLearning } from '../scripts/import-chalisa-learning.mjs';
const chapter = config.chapters[0];

test('chapter, image, fragment and existing verse links retain their destinations on the website', () => {
    assert.equal(rewriteLearningLink('02-hanuman-ji-in-the-ramayana.md#seven-kandas', chapter), '/learn/foundations/ramayana-poets-and-tellings/#seven-kandas');
    assert.equal(rewriteLearningLink('../assets/images/yuga-durations.png', chapter), '/assets/chalisa-learn/images/yuga-durations.png');
    assert.equal(rewriteLearningLink('../README.md', chapter), '/learn/');
    assert.equal(rewriteLearningLink('https://hanumanji.ai/chalisa/doha-01/?lang=en', chapter), '/chalisa/doha-01/?lang=en');
    assert.equal(rewriteLearningLink('06-learning-from-hanuman-ji.md', chapter), '/learn/hanuman-chalisa/living-the-chalisa/');
    assert.equal(rewriteLearningLink('https://example.com/reference#p1', chapter), 'https://example.com/reference#p1');
    assert.equal(rewriteLearningLink('#local-section', chapter), '#local-section');
});

test('adaptation preserves the opening question, source attribution, image alt text and expandable notes', () => {
    const input = '# Part 1 — My chapter\n\n## What is this?\n\n![Useful alt text](../assets/images/example.png)\n\n<details>\n<summary>Sources</summary>\n\n- [Original reference](https://example.com/source)\n\n</details>\n\n---\n\n[Start here](../README.md) · [Next chapter](02-hanuman-ji-in-the-ramayana.md)\n';
    const output = adaptChapter(input, chapter);
    assert.match(output, /title: "My chapter"/);
    assert.match(output, /## What is this\?/);
    assert.match(output, /!\[Useful alt text\]\(\/assets\/chalisa-learn\/images\/example.png\)/);
    assert.match(output, /<details markdown="1">/);
    assert.match(output, /https:\/\/example.com\/source/);
    assert.ok(!output.includes('[Start here]'));
    assert.ok(output.includes('source_file: ' + JSON.stringify('chapters/' + chapter.source)));
});

test('pinned imports handle checkout paths with spaces and reject source/output drift', async t => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'chalisa-learning-test-'));
    t.after(() => fs.rm(dir, { recursive: true, force: true }));
    const source = path.join(dir, 'source'), target = path.join(dir, 'target');
    await fs.mkdir(path.join(source, 'chapters'), { recursive: true });
    await fs.mkdir(path.join(source, 'assets/images'), { recursive: true });
    await fs.writeFile(path.join(source, 'chapters', chapter.source), '# Part 1 — Test\n\n## Opening question\n\n![Alt](../assets/images/test.png)\n');
    await fs.writeFile(path.join(source, 'assets/images/test.png'), 'test-image-bytes');
    await fs.writeFile(path.join(source, 'LICENSE'), 'Source license');
    const git = args => execFileSync('git', ['-C', source, ...args], { encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_NAME: 'Test', GIT_AUTHOR_EMAIL: 'test@example.invalid', GIT_COMMITTER_NAME: 'Test', GIT_COMMITTER_EMAIL: 'test@example.invalid' } });
    git(['init', '-q']); git(['add', '.']); git(['commit', '-qm', 'fixture']);
    const settings = { ...config, revision: git(['rev-parse', 'HEAD']).trim(), chapters: [chapter] };
    const checkout = path.join(dir, 'Hanuman GPT हिन्दी');
    await fs.mkdir(path.join(checkout, 'scripts'), { recursive: true });
    await fs.mkdir(path.join(checkout, '_data'), { recursive: true });
    const cli = path.join(checkout, 'scripts/import-chalisa-learning.mjs');
    await fs.copyFile(new URL('../scripts/import-chalisa-learning.mjs', import.meta.url), cli);
    await fs.writeFile(path.join(checkout, '_data/chalisa-learning.json'), JSON.stringify(settings));
    const cliPath = await fs.realpath(cli);
    const run = extra => execFileSync(process.execPath, [cliPath, '--source', source, ...extra], { cwd: dir, encoding: 'utf8', stdio: 'pipe' });
    run([]);
    const actualChapter = await fs.readFile(path.join(checkout, '_learning', chapter.source), 'utf8');
    assert.match(actualChapter, /## Opening question/);
    run(['--check']);
    assert.deepEqual(await importLearning({ source, target, settings }), { chapters: 1, images: 1, revision: settings.revision });
    await importLearning({ source, target, settings, check: true });
    const imported = path.join(target, '_learning', chapter.source);
    await fs.appendFile(imported, 'unreviewed edit');
    await assert.rejects(importLearning({ source, target, settings, check: true }), /differs from source/);
    await assert.rejects(importLearning({ source, target, settings: { ...settings, revision: 'wrong' } }), /pinned revision/);
    await fs.appendFile(path.join(source, 'chapters', chapter.source), 'dirty edit');
    await assert.rejects(importLearning({ source, target, settings }), /uncommitted changes/);

    await fs.writeFile(path.join(source, 'chapters', chapter.source), '# Part 1 — Updated chapter\n\nRevised body.\n');
    git(['add', '.']); git(['commit', '-qm', 'guide update']);
    const publishedRevision = git(['rev-parse', 'HEAD']).trim();
    const registry = path.join(checkout, '_data/chalisa-learning.json');
    const staleChapter = path.join(checkout, '_learning', 'removed.md');
    const oldImage = path.join(checkout, 'assets/chalisa-learn/images/test.png');
    await fs.writeFile(staleChapter, 'stale chapter');
    assert.throws(() => run(['--build-revision', settings.revision]), /must match pinned revision/);
    assert.equal(JSON.parse(await fs.readFile(registry, 'utf8')).revision, settings.revision);
    run(['--build-revision', publishedRevision]);
    assert.equal(JSON.parse(await fs.readFile(registry, 'utf8')).revision, publishedRevision);
    assert.match(await fs.readFile(path.join(checkout, '_learning', chapter.source), 'utf8'), /Revised body/);
    await assert.rejects(fs.access(staleChapter), { code: 'ENOENT' });
    await assert.rejects(fs.access(oldImage), { code: 'ENOENT' });
    run(['--check']);
});

test('Hindi view hides English chapters and the Read in English link preserves its explicit language', async () => {
    const languageSource = await fs.readFile(new URL('../assets/js/language.js', import.meta.url), 'utf8');
    const english = { style: {}, getAttribute: () => 'en' };
    const hindi = { style: {}, getAttribute: () => 'hi' };
    const attributes = { href: '/chalisa/learn/?lang=en', 'data-fixed-lang': 'en' };
    const link = { getAttribute: key => attributes[key] ?? null, setAttribute: (key, value) => { attributes[key] = value; } };
    const context = vm.createContext({
        window: { location: { href: 'https://hanumanji.ai/chalisa/learn/?lang=hi', search: '?lang=hi' } }, URL, URLSearchParams,
        localStorage: { getItem() { return null; } },
        document: { addEventListener() {}, getElementById() { return null; }, querySelectorAll: selector => selector === '[data-lang]' ? [english, hindi] : [link] }
    });
    vm.runInContext(languageSource, context); context.initLanguage();
    assert.equal(english.style.display, 'none');
    assert.equal(hindi.style.display, '');
    assert.equal(attributes.href, '/chalisa/learn/?lang=en');
    const notice = await fs.readFile(new URL('../_includes/learning-hindi-notice.html', import.meta.url), 'utf8');
    assert.ok(notice.includes('हिन्दी संस्करण जल्द आ रहा है'));
});


test('learning routes separate shared foundations from the Chalisa path and canonicalize old links', () => {
    for (const entry of config.chapters) {
        const track = entry.number === 1 ? 'background' : entry.number <= 4 ? 'foundations' : 'hanuman-chalisa';
        assert.equal(entry.track, track);
        assert.equal(entry.route, '/learn/' + (entry.number <= 4 ? 'foundations' : 'hanuman-chalisa') + '/' + entry.slug + '/');
        assert.equal(rewriteLearningLink('https://hanumanji.ai/chalisa/learn/' + entry.slug + '/?lang=en#section', chapter), entry.route + '?lang=en#section');
    }
    assert.equal(config.repository, 'sanatan-learnings/hanuman-guide');
    assert.match(config.revision, /^[a-f0-9]{40}$/);
    assert.equal(config.title, 'Hanuman Guide');
    assert.match(config.credit, /Sanatan Learnings and contributors/);
    assert.match(config.credit, /originally Hanuman Chalisa Decoded/);
});

test('English learning section links override a saved Hindi preference and preserve fragments', async () => {
    const languageSource = await fs.readFile(new URL('../assets/js/language.js', import.meta.url), 'utf8');
    for (const hash of ['foundations', 'start-here', 'text-paths', 'background']) {
        const attributes = { href: '/learn/?lang=en#' + hash };
        const link = { getAttribute: key => attributes[key] ?? null, setAttribute: (key, value) => { attributes[key] = value; } };
        const context = vm.createContext({
            window: { location: { href: 'https://hanumanji.ai/learn/?lang=en', search: '?lang=en' } }, URL, URLSearchParams,
            localStorage: { getItem() { return 'hi'; } },
            document: { addEventListener() {}, getElementById() { return null; }, querySelectorAll: selector => selector === '[data-lang]' ? [] : [link] }
        });
        vm.runInContext(languageSource, context); context.initLanguage();
        const destination = new URL(attributes.href, 'https://hanumanji.ai');
        assert.equal(destination.searchParams.get('lang'), 'en');
        assert.equal(destination.hash, '#' + hash);
        assert.equal(context.getCurrentLanguage(), 'en');
    }
});


test('first-time reading order begins with Hanuman Ji and leaves chronology optional', () => {
    assert.deepEqual(config.chapters.filter(chapter => chapter.track === 'foundations').map(chapter => chapter.number), [3, 2, 4]);
    assert.deepEqual(config.chapters.filter(chapter => chapter.track !== 'background' && chapter.status === 'published').map(chapter => chapter.number), [3, 2, 4, 5, 6]);
    assert.deepEqual(config.chapters.filter(chapter => chapter.track === 'background').map(chapter => chapter.number), [1]);
    assert.equal(config.chapters.find(chapter => chapter.number === 3).title, 'Meet Hanuman Ji');
    assert.equal(config.chapters.find(chapter => chapter.number === 7).status, 'in-development');
});


test('display numbers follow the story while IDs and appendix remain stable', () => {
    assert.deepEqual(config.chapters.map(chapter => chapter.display_number), [1, 2, 3, 4, 5, 6, null]);
    for (const entry of config.chapters) {
        const prefix = entry.display_number === null ? 'Appendix — ' : 'Part ' + entry.display_number + ' — ';
        const output = adaptChapter('# ' + prefix + entry.title + '\n\nBody\n', entry);
        assert.ok(output.includes('title: ' + JSON.stringify(entry.title)));
        assert.ok(output.includes('part: ' + entry.number + '\n'));
        assert.throws(() => adaptChapter('# Part 9 — Wrong number\n\nBody\n', entry), /reading order/);
    }
});
