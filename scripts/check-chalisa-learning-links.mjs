import fs from 'node:fs/promises';
import path from 'node:path';
import config from '../_data/chalisa-learning.json' with { type: 'json' };
import { learningRoute } from './import-chalisa-learning.mjs';
import vm from 'node:vm';
const destination = path.resolve(process.argv[2] || '_site');
const routes = ['/learn/', '/learn/hanuman-chalisa/', ...config.chapters.map(learningRoute)];
const failures = [];
for (const route of routes) {
    const file = path.join(destination, route, 'index.html');
    let html;
    try { html = await fs.readFile(file, 'utf8'); } catch { failures.push('Missing page: ' + route); continue; }
    const main = html.match(/<main[^>]*>([\s\S]*?)<\/main>/)?.[1];
    if (!main) { failures.push('Missing page content: ' + route); continue; }
    for (const match of main.matchAll(/(?:href|src)="([^"]+)"/g)) {
        const href = match[1].replaceAll('&amp;', '&');
        if (!href.startsWith('/') && !href.startsWith('#')) continue;
        const url = new URL(href, 'https://local.invalid' + route);
        if (href.startsWith('/learn/') && url.pathname === '/learn/' && url.hash && url.searchParams.get('lang') !== 'en') failures.push(route + ': section link loses English selection ' + href);
        let target = path.join(destination, decodeURIComponent(url.pathname));
        if (url.pathname.endsWith('/')) target = path.join(target, 'index.html');
        try {
            const content = await fs.readFile(target);
            if (url.hash && target.endsWith('.html') && !content.toString().includes('id="' + decodeURIComponent(url.hash.slice(1)) + '"')) failures.push(route + ': missing anchor ' + href);
        } catch { failures.push(route + ': missing destination ' + href); }
    }
}
const redirects = await fs.readFile(path.join(destination, '_redirects'), 'utf8');
const legacy = new Map([['/chalisa/learn/', '/learn/hanuman-chalisa/'], ...config.chapters.map(chapter => ['/chalisa/learn/' + chapter.slug + '/', learningRoute(chapter)])]);
for (const [oldRoute, target] of legacy) {
    const html = await fs.readFile(path.join(destination, oldRoute, 'index.html'), 'utf8');
    if (!redirects.includes(`${oldRoute} ${target} 301`)) failures.push('Missing permanent redirect: ' + oldRoute);
    const script = html.match(/<script>([\s\S]*?)<\/script>/)?.[1];
    let actual;
    vm.runInNewContext(script || '', { window: { location: { search: '?lang=hi', hash: '#my-section', replace(value) { actual = value; } } } });
    if (actual !== target + '?lang=hi#my-section') failures.push('Redirect loses language or anchor: ' + oldRoute);
}
const landing = await fs.readFile(path.join(destination, 'learn/index.html'), 'utf8');
if (!landing.includes('id="foundations"') || !landing.includes('id="text-paths"')) failures.push('Learn hub must expose foundations and text paths');
if (failures.length) { console.error(failures.join('\n')); process.exitCode = 1; }
else console.log('Verified Learn hubs, seven chapter destinations, graphics, verse links, anchors and eight query/hash-preserving legacy redirects.');
