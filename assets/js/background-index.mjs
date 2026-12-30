import { validateEmbeddingVector } from './embedding-protocol.mjs';
import { sourceIdentity } from './guidance-sources.mjs';

// Keep vectors in the user's selected embedding space. No cross-provider fallback.
export function mergeBackgroundIndex(target, bundle, selection, collections, languages = ['en', 'hi']) {
    const profile = bundle.embeddings?.find(p => p.provider === selection.provider && p.model === selection.model);
    if (!profile || profile.dimensions !== selection.profile.dimensions || !Array.isArray(bundle.entries)
        || profile.episodes?.length !== bundle.entries.length) throw Error('Background embedding profile mismatch');
    const vectors = new Map(profile.episodes.map(item => [item.id, item.embedding]));
    if (vectors.size !== bundle.entries.length) throw Error('Duplicate background vectors');
    const additions = { en: [], hi: [] }, seen = new Set();
    for (const entry of bundle.entries) {
        const identity = sourceIdentity(entry, collections);
        if (identity.type !== 'background' || seen.has(identity.id)) throw Error('Unregistered or duplicate background passage');
        seen.add(identity.id);
        const embedding = vectors.get(identity.localId);
        validateEmbeddingVector(embedding, selection.profile.dimensions);
        for (const lang of languages) {
            if (typeof entry[`story_${lang}`] !== 'string' || !entry[`story_${lang}`].trim()) throw Error('Missing background summary');
            additions[lang].push({ ...identity, kind: 'background', title: entry[`title_${lang}`], embedding,
                metadata: { literal_translation: entry[`story_${lang}`], transliteration: entry.original_en } });
        }
    }
    for (const lang of languages) target.verses[lang].push(...additions[lang]);
    return target;
}
