import fs from 'node:fs/promises';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import config from '../_data/chalisa-learning.json' with { type: 'json' };

const root = fileURLToPath(new URL('../', import.meta.url));
export function learningRoute(chapter) { return chapter.route || '/chalisa/learn/' + chapter.slug + '/'; }

export function rewriteLearningLink(href, chapter, settings = config) {
    if (/^https:\/\/(?:www\.)?hanumanji\.ai\//.test(href)) {
        const url = new URL(href);
        href = url.pathname + url.search + url.hash;
    }
    if (href.startsWith('/chalisa/learn/')) {
        const url = new URL(href, 'https://guide.invalid');
        const legacy = settings.chapters.find(item => url.pathname === '/chalisa/learn/' + item.slug + '/');
        if (legacy) return learningRoute(legacy) + url.search + url.hash;
        if (url.pathname === '/chalisa/learn/') return '/learn/hanuman-chalisa/' + url.search + url.hash;
    }
    if (/^(?:[a-z]+:|\/|#)/i.test(href)) return href;
    const url = new URL(href, 'https://guide.invalid/chapters/' + chapter.source);
    const destination = settings.chapters.find(item => url.pathname === '/chapters/' + item.source);
    if (destination) return learningRoute(destination) + url.search + url.hash;
    if (url.pathname === '/README.md') return '/learn/' + url.hash;
    if (url.pathname.startsWith('/assets/images/')) return '/assets/chalisa-learn/images/' + url.pathname.slice('/assets/images/'.length) + url.hash;
    return 'https://github.com/' + settings.repository + '/blob/' + settings.revision + url.pathname + url.hash;
}

export function adaptChapter(text, chapter, settings = config) {
    const heading = text.match(/^# (.+)\r?\n/);
    if (!heading) throw new Error('Missing chapter title: ' + chapter.source);
    if (Object.hasOwn(chapter, 'display_number')) {
        const expected = chapter.display_number === null ? 'Appendix — ' : 'Part ' + chapter.display_number + ' — ';
        if (!heading[1].startsWith(expected)) throw new Error('Chapter heading does not match reading order: ' + chapter.source);
    }
    let body = text.slice(heading[0].length).trim();
    // Site navigation replaces the guide's equivalent GitHub footer links.
    body = body.replace(/\n---\s*\n\[Start here\][^\n]*\s*$/, '').trim();
    body = body.replace(/(\]\()([^\s)]+)(\))/g, (_, start, href, end) => start + rewriteLearningLink(href, chapter, settings) + end);
    body = body.replace(/!\[([^\]]*)\]\((\/assets\/chalisa-learn\/images\/[^)]+)\)/g,
        (_, alt, src) => '[![' + alt + '](' + src + ')](' + src + ')');
    // Kramdown needs explicit Markdown processing inside expandable HTML blocks.
    body = body.replace(/<details>/g, '<details markdown="1">');
    // Preserve the source's intentional poetic line breaks without trailing whitespace.
    body = body.replace(/ {2,}$/gm, '<br>');
    const title = heading[1].replace(/^(?:Part \d+|Appendix)\s*[—–-]\s*/, '');
    const frontMatter = [
        '---', 'layout: learning', 'learning: true', 'lang: en',
        'title: ' + JSON.stringify(title), 'description: ' + JSON.stringify(chapter.question),
        'part: ' + chapter.number, 'chapter_number: ' + (Object.hasOwn(chapter, 'display_number') ? chapter.display_number : chapter.number), 'permalink: ' + learningRoute(chapter),
        'source_file: ' + JSON.stringify('chapters/' + chapter.source), '---',
        '<!-- Generated from the pinned guide revision. Edit the source repository, then run scripts/import-chalisa-learning.mjs. -->', ''
    ].join('\n');
    return frontMatter + body + '\n';
}

export async function importLearning({ source, target = root, check = false, settings = config, prune = false } = {}) {
    if (!source) throw new Error('--source must point to a checkout of ' + settings.repository);
    const revision = execFileSync('git', ['-C', source, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
    if (revision !== settings.revision) throw new Error('Source checkout must match pinned revision ' + settings.revision);
    const dirty = execFileSync('git', ['-C', source, 'status', '--porcelain', '--untracked-files=no'], { encoding: 'utf8' }).trim();
    if (dirty) throw new Error('Source checkout has uncommitted changes');
    const outputs = new Map();
    const images = new Set();
    for (const chapter of settings.chapters.filter(item => item.status === 'published')) {
        const text = await fs.readFile(path.join(source, 'chapters', chapter.source), 'utf8');
        const adapted = adaptChapter(text, chapter, settings);
        outputs.set('_learning/' + chapter.source, Buffer.from(adapted));
        for (const match of adapted.matchAll(/\]\(\/assets\/chalisa-learn\/images\/([^\s)]+)\)/g)) images.add(match[1]);
    }
    for (const name of images) {
        if (name.includes('..') || name.includes('/') || !/^[a-zA-Z0-9.-]+$/.test(name)) throw new Error('Invalid guide image name');
        outputs.set('assets/chalisa-learn/images/' + name, await fs.readFile(path.join(source, 'assets/images', name)));
    }
    outputs.set('assets/chalisa-learn/SOURCE-LICENSE.txt', await fs.readFile(path.join(source, 'LICENSE')));
    for (const [file, content] of outputs) {
        const destination = path.join(target, file);
        if (check) {
            let actual;
            try { actual = await fs.readFile(destination); } catch { throw new Error('Missing imported file: ' + file); }
            if (!content.equals(actual)) throw new Error('Imported content differs from source: ' + file);
        } else {
            await fs.mkdir(path.dirname(destination), { recursive: true });
            await fs.writeFile(destination, content);
        }
    }
    if (prune) {
        for (const directory of ['_learning', 'assets/chalisa-learn/images']) {
            const destination = path.join(target, directory);
            await fs.mkdir(destination, { recursive: true });
            for (const file of await fs.readdir(destination, { withFileTypes: true })) {
                const relative = directory + '/' + file.name;
                if (file.isFile() && !outputs.has(relative)) await fs.unlink(path.join(target, relative));
            }
        }
    }
    return { chapters: settings.chapters.filter(item => item.status === 'published').length, images: images.size, revision };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    const args = process.argv.slice(2), options = {};
    let buildRevision;
    for (let i = 0; i < args.length; i++) {
        if (args[i] === '--check') options.check = true;
        else if (args[i] === '--source' && args[i + 1]) options.source = args[++i];
        else if (args[i] === '--build-revision' && args[i + 1]) buildRevision = args[++i];
        else throw new Error('Usage: --source PATH [--check | --build-revision FULL_SHA]');
    }
    if (buildRevision) {
        if (options.check || !/^[a-f0-9]{40}$/.test(buildRevision)) throw new Error('Expected a full guide commit SHA for the build');
        options.settings = { ...config, revision: buildRevision };
        options.prune = true;
    }
    try {
        const result = await importLearning(options);
        if (buildRevision) {
            await fs.writeFile(path.join(root, '_data/chalisa-learning.json'), JSON.stringify(options.settings, null, 2) + '\n');
        }
        console.log(JSON.stringify(result));
    } catch (error) {
        console.error(error.message);
        process.exitCode = 1;
    }
}
