import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import fixtures from '../tests/fixtures/embedding-evaluation.json' with { type: 'json' };
import { root, readJson, fingerprint, renderPassage, candidateSelection, sourceCollections, requestVectors, rankPassages, scoreRanking } from './lib/embedding-tools.mjs';
import { validateEmbeddingMetadata, validateEmbeddingVector } from '../assets/js/embedding-protocol.mjs';

export async function evaluate({ output, sourceRoot = root, nvidiaIndex, env = process.env, fetcher = fetch, cases = fixtures } = {}) {
    if (!output) throw new Error('--output PATH is required');
    const nvidia = candidateSelection(), openai = candidateSelection('openai');
    for (const selection of [nvidia, openai]) if (!env[selection.providerConfig.secret]?.trim()) throw new Error(selection.providerConfig.secret + ' is required');
    nvidiaIndex ||= path.join(sourceRoot, nvidia.indexPath.replace(/^\//, ''));
    const manifest = await readJson(nvidiaIndex);
    validateEmbeddingMetadata(nvidia, manifest, true);
    const sources = await sourceCollections(sourceRoot);
    if (manifest.files?.length !== sources.length || new Set(manifest.files.map(entry => entry.collection)).size !== sources.length) throw new Error('Unequal collection coverage');
    const corpus = { openai: { en: [], hi: [] }, 'nvidia-api': { en: [], hi: [] } };
    for (const { collection, data } of sources) {
        const entry = manifest.files.find(entry => entry.collection === collection);
        if (!entry) throw new Error('Missing NVIDIA collection: ' + collection);
        const file = entry.path.startsWith('/') ? path.join(sourceRoot, entry.path.replace(/^\//, '')) : path.join(path.dirname(nvidiaIndex), entry.path);
        const generated = await readJson(file);
        validateEmbeddingMetadata(nvidia, generated, true);
        for (const lang of ['en', 'hi']) {
            const a = data.verses[lang], b = generated.verses[lang];
            if (!Array.isArray(b) || a.length !== b.length || new Set(b.map(v => v.url)).size !== a.length || a.some(v => !b.some(other => other.url === v.url))) throw new Error('Unequal passage coverage: ' + collection + '/' + lang);
            for (const verse of a) {
                const peer = b.find(other => other.url === verse.url);
                const expected = fingerprint({ model: nvidia.model, dimensions: nvidia.profile.dimensions, options: nvidia.profile.passage_options, text: renderPassage(verse) });
                if (renderPassage(verse) !== renderPassage(peer) || peer.document_fingerprint !== expected) throw new Error('Stale NVIDIA passage: ' + verse.url);
            }
            for (const v of a) validateEmbeddingVector(v.embedding, openai.profile.dimensions);
            for (const v of b) validateEmbeddingVector(v.embedding, nvidia.profile.dimensions);
            corpus.openai[lang].push(...a); corpus['nvidia-api'][lang].push(...b);
        }
    }
    const handle = await fs.open(output, 'wx', 0o600);
    const rows = [];
    try {
        for (let i = 0; i < cases.length; i++) {
            const example = cases[i];
            for (const selection of i % 2 ? [openai, nvidia] : [nvidia, openai]) {
                const reply = await requestVectors(selection, example.query, 'query', env[selection.providerConfig.secret], fetcher);
                const ranking = rankPassages(reply.vectors[0], corpus[selection.provider][example.retrieval_language]);
                const result = { id: example.id, language: example.language, provider: selection.provider, model: selection.model,
                    latencyMs: reply.latencyMs, usage: reply.usage, costUsd: null,
                    ...scoreRanking(ranking, example.expected_urls), top10: ranking.slice(0, 10) };
                rows.push(result);
                await handle.write(JSON.stringify(result) + '\n');
            }
        }
    } finally { await handle.close(); }
    const summary = {};
    for (const selection of [openai, nvidia]) {
        const modelRows = rows.filter(row => row.provider === selection.provider);
        const latency = modelRows.map(row => row.latencyMs).sort((a, b) => a - b);
        summary[selection.provider] = { queries: modelRows.length,
            hitAt3: modelRows.reduce((sum, row) => sum + row.hitAt3, 0) / modelRows.length,
            mrrAt10: modelRows.reduce((sum, row) => sum + row.reciprocalRankAt10, 0) / modelRows.length,
            medianLatencyMs: latency[Math.floor(latency.length / 2)], costUsd: null };
    }
    return summary;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    const args = process.argv.slice(2), options = {};
    for (let i = 0; i < args.length; i += 2) {
        const name = { '--output': 'output', '--nvidia-index': 'nvidiaIndex' }[args[i]];
        if (!name || !args[i + 1]) throw new Error('Usage: --output PATH [--nvidia-index PATH]');
        options[name] = args[i + 1];
    }
    evaluate(options).then(summary => console.log(JSON.stringify(summary, null, 2))).catch(error => { console.error(error.message); process.exitCode = 1; });
}
