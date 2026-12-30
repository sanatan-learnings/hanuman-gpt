import { mergeBackgroundIndex } from './background-index.mjs';
import { validateEmbeddingMetadata, validateEmbeddingVector } from './embedding-protocol.mjs';

export function createGuidanceIndexLoader({ fetchJson, collections, onLoad = () => {} }) {
    const cache = new Map();
    return function loadIndex(selection, language) {
        if (!['en', 'hi'].includes(language)) throw Error('Unsupported Guidance index language');
        const key = JSON.stringify([selection.provider, selection.model, selection.indexPath, language]);
        if (!cache.has(key)) {
            const started = Date.now();
            const loading = fetchIndex(selection, language, fetchJson, collections).then(rows => {
                onLoad(selection, Date.now() - started, 'success');
                return rows;
            }).catch(error => {
                cache.delete(key);
                onLoad(selection, Date.now() - started, 'failure');
                throw error;
            });
            cache.set(key, loading);
        }
        return cache.get(key);
    };
}

async function fetchIndex(selection, language, fetchJson, collections) {
    const manifest = await fetchJson(selection.indexPath.replace(/\.json$/u, `.${language}.json`));
    validateEmbeddingMetadata(selection, manifest, true);
    if (manifest.language !== language || !Array.isArray(manifest.files) || !manifest.files.length
        || !Array.isArray(manifest.background)) throw Error('Invalid Guidance language manifest');

    const shards = await Promise.all(manifest.files.map(async entry => {
        const payload = await fetchJson(entry.path);
        validateEmbeddingMetadata(selection, payload, true);
        if (payload.language !== language || !Array.isArray(payload.verses) || payload.verses.length !== entry.count) {
            throw Error('Guidance language or passage count mismatch');
        }
        return payload.verses.map(verse => {
            validateEmbeddingVector(verse.embedding, selection.profile.dimensions);
            return { ...verse, collection: verse.collection || entry.collection };
        });
    }));
    const target = { verses: { [language]: shards.flat() } };
    for (const bundle of manifest.background) mergeBackgroundIndex(target, bundle, selection, collections, [language]);
    return target.verses[language];
}
