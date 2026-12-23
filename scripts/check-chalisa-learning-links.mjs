import fs from 'node:fs/promises';
import path from 'node:path';
import config from '../_data/chalisa-learning.json' with { type: 'json' };
const destination = path.resolve(process.argv[2] || '_site');
const routes = ['/chalisa/learn/', ...config.chapters.map(chapter => '/chalisa/learn/' + chapter.slug + '/')];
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
        let target = path.join(destination, decodeURIComponent(url.pathname));
        if (url.pathname.endsWith('/')) target = path.join(target, 'index.html');
        try {
            const content = await fs.readFile(target);
            if (url.hash && target.endsWith('.html') && !content.toString().includes('id="' + decodeURIComponent(url.hash.slice(1)) + '"')) failures.push(route + ': missing anchor ' + href);
        } catch { failures.push(route + ': missing destination ' + href); }
    }
}
if (failures.length) { console.error(failures.join('\n')); process.exitCode = 1; }
else console.log('Verified guide landing, seven chapter destinations, graphics, verse links and anchors.');
