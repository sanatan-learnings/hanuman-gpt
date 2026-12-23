import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { pathToFileURL } from 'node:url';
import { root, readJson, fingerprint, candidateSelection, renderPassage, sourceCollections, requestVectors } from './lib/embedding-tools.mjs';
import { validateEmbeddingVector } from '../assets/js/embedding-protocol.mjs';

export async function generate({ sourceRoot = root, outputDir, cacheDir, batchSize = 16, key = process.env.NVIDIA_API_KEY, fetcher = fetch, log = console.log } = {}) {
    const selection = candidateSelection();
    if (!key?.trim()) throw new Error('NVIDIA_API_KEY is required');
    if (!Number.isInteger(batchSize) || batchSize < 1 || batchSize > 16) throw new Error('Batch size must be 1–16');
    outputDir ||= path.join(sourceRoot, path.dirname(selection.indexPath).replace(/^\//, ''));
    cacheDir ||= path.join(os.tmpdir(), 'hanuman-nemotron-embed-v1-cache');
    try { await fs.access(path.join(outputDir, 'index.json')); throw new Error('Index already exists; choose a new versioned output directory'); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
    const sources = await sourceCollections(sourceRoot);
    await fs.mkdir(cacheDir, { recursive: true, mode: 0o700 });
    const all = sources.flatMap(({ collection, data }) => ['en', 'hi'].flatMap(lang => data.verses[lang].map(verse => ({ collection, lang, verse, text: renderPassage(verse) }))));
    for (const row of all) {
        row.id = fingerprint({ model: selection.model, dimensions: selection.profile.dimensions, options: selection.profile.passage_options, text: row.text });
        try { row.embedding = validateEmbeddingVector((await readJson(path.join(cacheDir, row.id + '.json'))).embedding, selection.profile.dimensions); }
        catch (error) { if (error.code !== 'ENOENT') throw error; }
    }
    const pending = all.filter(row => !row.embedding);
    log(`Passages: ${all.length}; cached: ${all.length - pending.length}; pending: ${pending.length}`);
    for (let offset = 0; offset < pending.length; offset += batchSize) {
        const batch = pending.slice(offset, offset + batchSize);
        const reply = await requestVectors(selection, batch.map(row => row.text), 'passage', key, fetcher);
        for (let i = 0; i < batch.length; i++) {
            batch[i].embedding = reply.vectors[i];
            await fs.writeFile(path.join(cacheDir, batch[i].id + '.json'), JSON.stringify({ embedding: reply.vectors[i] }), { mode: 0o600 });
        }
        log(`Generated ${Math.min(offset + batchSize, pending.length)}/${pending.length} pending passages`);
    }
    await fs.mkdir(outputDir, { recursive: true });
    const metadata = { provider: selection.provider, model: selection.model, dimensions: selection.profile.dimensions,
        query_options: selection.profile.query_options, passage_options: selection.profile.passage_options, generated_at: new Date().toISOString() };
    const files = [];
    for (const { collection } of sources) {
        const verses = { en: [], hi: [] };
        for (const row of all.filter(row => row.collection === collection)) {
            verses[row.lang].push({ ...row.verse, embedding: row.embedding, document_fingerprint: row.id });
        }
        const payload = { ...metadata, collection, verses };
        const file = collection + '.json';
        await fs.writeFile(path.join(outputDir, file), JSON.stringify(payload) + '\n');
        files.push({ collection, path: file, counts: { en: verses.en.length, hi: verses.hi.length } });
    }
    // Publish a manifest only after every passage and collection succeeds.
    const manifest = { ...metadata, version: 1, files };
    await fs.writeFile(path.join(outputDir, 'index.json'), JSON.stringify(manifest, null, 2) + '\n', { flag: 'wx' });
    log('Complete: ' + path.join(outputDir, 'index.json'));
    return manifest;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    const args = process.argv.slice(2), options = {};
    for (let i = 0; i < args.length; i += 2) {
        const key = { '--output-dir': 'outputDir', '--cache-dir': 'cacheDir', '--batch-size': 'batchSize' }[args[i]];
        if (!key || !args[i + 1]) throw new Error('Usage: --output-dir PATH --cache-dir PATH --batch-size N');
        options[key] = key === 'batchSize' ? Number(args[i + 1]) : args[i + 1];
    }
    generate(options).catch(error => { console.error(error.message); process.exitCode = 1; });
}
