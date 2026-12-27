// Shared, network-free passage selection for Guidance and its evaluation script.
const DEFAULTS = Object.freeze({
    candidate_pool_size: 20, context_verse_limit: 6,
    min_semantic_similarity: 0.2, relative_score_floor: 0.7,
    collection_diversity_bonus: 0.015, keyword_min_coverage: 0.2,
    rerank_enabled: true, developer_diagnostics: false
});

export function normalizeRetrievalConfig(value = {}) {
    const input = value && typeof value === 'object' ? value : {};
    const bounded = (key, min, max, integer = false) => {
        const number = input[key];
        return typeof number === 'number' && Number.isFinite(number)
            && number >= min && number <= max && (!integer || Number.isInteger(number))
            ? number : DEFAULTS[key];
    };
    const candidate_pool_size = bounded('candidate_pool_size', 1, 100, true);
    return {
        candidate_pool_size,
        context_verse_limit: Math.min(candidate_pool_size, bounded('context_verse_limit', 1, 12, true)),
        min_semantic_similarity: bounded('min_semantic_similarity', 0, 1),
        relative_score_floor: bounded('relative_score_floor', 0, 1),
        collection_diversity_bonus: bounded('collection_diversity_bonus', 0, 0.05),
        keyword_min_coverage: bounded('keyword_min_coverage', 0, 1),
        rerank_enabled: typeof input.rerank_enabled === 'boolean' ? input.rerank_enabled : DEFAULTS.rerank_enabled,
        developer_diagnostics: input.developer_diagnostics === true
    };
}

export function cosineSimilarity(left, right) {
    if (!Array.isArray(left) || !Array.isArray(right) || left.length !== right.length) {
        throw Error('Vectors must have the same dimensions');
    }
    let dot = 0, leftNorm = 0, rightNorm = 0;
    for (let i = 0; i < left.length; i++) {
        if (!Number.isFinite(left[i]) || !Number.isFinite(right[i])) throw Error('Non-finite vector');
        dot += left[i] * right[i]; leftNorm += left[i] ** 2; rightNorm += right[i] ** 2;
    }
    return leftNorm && rightNorm ? dot / Math.sqrt(leftNorm * rightNorm) : 0;
}

export function rankSemanticVerses(verses, queryEmbedding) {
    return verses.map(verse => ({ ...verse, similarity: cosineSimilarity(queryEmbedding, verse.embedding) }))
        .sort((a, b) => b.similarity - a.similarity);
}

const STOP_WORDS = new Set(('a an the i me my myself we our you your how what why when where can could would should '
    + 'do does did is are am be to of for and or in on at with from that this it without '
    + 'मैं मुझे मेरी मेरा मेरे हम आप अपने अपनी कैसे क्या क्यों कब कहाँ को का की के से में पर और या है हैं हूँ हूं '
    + 'करूँ करूं करें कर करूँगा चाहता चाहती चाहिए').split(/\s+/u));
const tokenize = value => String(value || '').normalize('NFKC').toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) || [];

export function rankKeywordVerses(verses, query) {
    const words = [...new Set(tokenize(query).filter(word => !STOP_WORDS.has(word)))];
    if (!words.length) return [];
    return verses.map(verse => {
        const meta = verse.metadata || {};
        const vocabulary = new Set(tokenize([verse.title, meta.transliteration,
            meta.literal_translation, meta.devanagari].filter(Boolean).join(' ')));
        const matches = words.filter(word => vocabulary.has(word)).length;
        return { ...verse, similarity: matches / words.length };
    }).sort((a, b) => b.similarity - a.similarity);
}

function uniqueVerses(ranked) {
    const urls = new Set(), texts = new Set();
    return ranked.filter(verse => {
        const url = String(verse.url || '').split(/[?#]/u)[0].replace(/\/+$/u, '');
        // Printed verse numbers and punctuation do not make a second copy a new passage.
        const text = String(verse.metadata?.devanagari || '').normalize('NFKC').replace(/[^\p{L}\p{M}]/gu, '');
        if ((url && urls.has(url)) || (text && texts.has(text))) return false;
        if (url) urls.add(url);
        if (text) texts.add(text);
        return true;
    });
}

export function selectPassages(scored, config = {}, method = 'semantic') {
    if (!['semantic', 'keyword'].includes(method)) throw Error('Unknown retrieval method');
    const settings = normalizeRetrievalConfig(config);
    const ranked = scored.filter(verse => Number.isFinite(verse.similarity))
        .slice().sort((a, b) => b.similarity - a.similarity);
    const candidates = uniqueVerses(ranked).slice(0, settings.candidate_pool_size);
    const minimum = method === 'semantic' ? settings.min_semantic_similarity : settings.keyword_min_coverage;
    const scoreFloor = Math.max(minimum, (candidates[0]?.similarity || 0) * settings.relative_score_floor);
    const remaining = candidates.filter(verse => verse.similarity > 0 && verse.similarity >= scoreFloor);
    const selected = [], collections = new Set();
    while (remaining.length && selected.length < settings.context_verse_limit) {
        let best = 0;
        const adjusted = verse => verse.similarity + (verse.collection && !collections.has(verse.collection)
            ? settings.collection_diversity_bonus : 0);
        for (let i = 1; i < remaining.length; i++) {
            if (adjusted(remaining[i]) > adjusted(remaining[best])) best = i;
        }
        const [verse] = remaining.splice(best, 1);
        selected.push(verse);
        if (verse.collection) collections.add(verse.collection);
    }
    // Present the selected context in relevance order, independent of the diversity bonus.
    selected.sort((a, b) => b.similarity - a.similarity);
    return { candidates, selected, scoreFloor };
}

export function retrieveSemanticVerses(verses, embedding, config) {
    return selectPassages(rankSemanticVerses(verses, embedding), config, 'semantic');
}

export function retrieveKeywordVerses(verses, query, config) {
    return selectPassages(rankKeywordVerses(verses, query), config, 'keyword');
}
