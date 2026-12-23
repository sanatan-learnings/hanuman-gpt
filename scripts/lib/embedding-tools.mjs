import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import providers from '../../_data/embedding-providers.json' with { type: 'json' };
import indexes from '../../_data/embedding-indexes.json' with { type: 'json' };
import { resolveEmbeddingModel, buildEmbeddingRequest, validateEmbeddingVector, validateEmbeddingMetadata } from '../../assets/js/embedding-protocol.mjs';

export const root = new URL('../../', import.meta.url).pathname;
export const readJson = async file => JSON.parse(await fs.readFile(file, 'utf8'));
export const fingerprint = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
export function candidateSelection(provider = 'nvidia-api') {
    // Offline tooling may evaluate a candidate before its generated index is published.
    const candidates = { ...providers, [provider]: { ...providers[provider], enabled: true } };
    return resolveEmbeddingModel(candidates, indexes, provider);
}
export function renderPassage(verse) {
    return [verse.metadata?.collection_name, verse.title, verse.metadata?.devanagari,
        verse.metadata?.transliteration, verse.metadata?.literal_translation].filter(Boolean).join('\n');
}
export async function sourceCollections(sourceRoot = root) {
    const manifestPath = path.join(sourceRoot, 'data/embeddings/providers/openai/collections/index.json');
    const manifest = await readJson(manifestPath);
    const config = await fs.readFile(path.join(sourceRoot, '_data/collections.yml'), 'utf8');
    const enabled = [];
    let name;
    for (const line of config.split('\n')) {
        const heading = line.match(/^([a-z0-9-]+):\s*$/);
        if (heading) name = heading[1];
        if (/^  enabled: true\s*$/.test(line) && name) enabled.push(name);
    }
    const files = manifest.files;
    if (!Array.isArray(files) || !enabled.length || new Set(files.map(x => x.collection)).size !== files.length ||
        enabled.length !== files.length || enabled.some(name => !files.some(file => file.collection === name))) {
        throw new Error('OpenAI manifest must cover each enabled collection exactly once');
    }
    const baseline = candidateSelection('openai');
    const result = [];
    for (const entry of files) {
        const file = path.join(sourceRoot, entry.path.replace(/^\//, ''));
        const data = await readJson(file);
        validateEmbeddingMetadata(baseline, data, true);
        if (!data.verses?.en?.length || !data.verses?.hi?.length) throw new Error('Missing bilingual passages: ' + entry.collection);
        result.push({ collection: entry.collection, data });
    }
    return result;
}
export async function requestVectors(selection, input, purpose, key, fetcher = fetch) {
    if (!key?.trim()) throw new Error(selection.providerConfig.secret + ' is required');
    const request = buildEmbeddingRequest(selection, input, purpose);
    const start = Date.now();
    const response = await fetcher(request.url, {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
        body: JSON.stringify(request.body), signal: AbortSignal.timeout(60000)
    });
    if (!response.ok) throw new Error('Embedding request failed: HTTP ' + response.status + ' (' + selection.provider + ')');
    const data = await response.json();
    const count = Array.isArray(input) ? input.length : 1;
    if (!Array.isArray(data.data) || data.data.length !== count) throw new Error('Unexpected embedding batch size');
    const indexed = [...data.data].sort((a, b) => a.index - b.index);
    const vectors = indexed.map((entry, i) => {
        if (entry.index !== i) throw new Error('Missing or duplicate embedding batch index');
        return validateEmbeddingVector(entry.embedding, selection.profile.dimensions);
    });
    return { vectors, usage: data.usage || null, latencyMs: Date.now() - start };
}
export function rankPassages(vector, verses) {
    const cosine = other => {
        validateEmbeddingVector(other, vector.length);
        let dot = 0, a = 0, b = 0;
        for (let i = 0; i < vector.length; i++) { dot += vector[i] * other[i]; a += vector[i] ** 2; b += other[i] ** 2; }
        return a && b ? dot / Math.sqrt(a * b) : 0;
    };
    return verses.map(verse => ({ url: verse.url, score: cosine(verse.embedding) })).sort((a, b) => b.score - a.score);
}
export function scoreRanking(ranking, expectedUrls) {
    const rank = ranking.findIndex(row => expectedUrls.includes(row.url)) + 1;
    return { hitAt3: rank > 0 && rank <= 3 ? 1 : 0, reciprocalRankAt10: rank > 0 && rank <= 10 ? 1 / rank : 0, firstRelevantRank: rank || null };
}
