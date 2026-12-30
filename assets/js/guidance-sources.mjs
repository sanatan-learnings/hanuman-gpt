// Source identity and quotations belong to published records, never model output.
const UNITS = {
    chaupai: ['Chaupai', 'चौपाई'], doha: ['Doha', 'दोहा'], shloka: ['Shloka', 'श्लोक'],
    pada: ['Pada', 'पद'], chhanda: ['Chhanda', 'छंद'], soratha: ['Soratha', 'सोरठा'],
    chhappay: ['Chhappay', 'छप्पय'], jhulna: ['Jhulna', 'झूलना'],
    ghanakshari: ['Ghanakshari', 'घनाक्षरी'], savaiya: ['Savaiya', 'सवैया'],
    name: ['Name', 'नाम']
};
// Prose must not create a second citation channel. Derive meter names from the
// same registry as display labels, including its English/Hindi entry forms.
const REFERENCE_IN_PROSE = new RegExp(
    `(?:^|[^\\p{L}\\p{M}])(?:verse|passage|${Object.values(UNITS).flat().join('|')})s?`
    + '[\\s:#-]*(?:(?:entry|प्रविष्टि)[\\s:#-]*)?[0-9०-९]+', 'iu');
const CANONICAL_ID_IN_PROSE = /[a-z][a-z0-9-]*\/[a-z]+-(?:[0-9०-९]+|opening|closing)/iu;

export function sourceIdentity(verse, collections) {
    const background = /^\/background\/([a-z][a-z0-9-]*)\/([a-z][a-z0-9-]*)\/$/u.exec(verse?.url || '');
    if (background) {
        const [, key, localId] = background, config = collections[key];
        if (!config?.enabled || config.source_kind !== 'background' || !config.episode_ids?.includes(localId)
            || (verse.collection && verse.collection !== key)) throw Error('Unknown background passage');
        return { id: `background/${key}/${localId}`, collection: key, localId, url: verse.url, type: 'background' };
    }
    const match = /^\/([a-z][a-z0-9-]*)\/([a-z]+-(?:[0-9]+|opening|closing))\/$/u.exec(verse?.url || '');
    if (!match) throw Error('Invalid indexed source path');
    const key = Object.keys(collections).find(key => collections[key].enabled === true
        && collections[key].permalink_base === `/${match[1]}/`);
    if (!key || (verse.collection && verse.collection !== key)) throw Error('Unknown or mismatched collection');
    return { id: `${key}/${match[2]}`, collection: key, localId: match[2], url: verse.url };
}

export function verifiedSource(verse, record, collections, lang) {
    const identity = sourceIdentity(verse, collections);
    if (identity.type === 'background') {
        if (!record || record.schema_version !== '1.0' || record.type !== 'background' || record.id !== identity.id
            || record.collection !== identity.collection || record.language !== lang
            || typeof record.summary !== 'string' || !record.summary.trim()
            || typeof record.original_excerpt !== 'string' || !record.original_excerpt.trim()
            || typeof record.label !== 'string' || !record.label.trim()
            || !/^[a-f0-9]{64}$/u.test(record.source_sha256 || '')) throw Error('Published background metadata mismatch');
        const canonical = new URL(record.canonical_url), citation = new URL(record.source_url);
        if (!['https:', 'http:'].includes(canonical.protocol) || canonical.pathname !== identity.url
            || !['https:', 'http:'].includes(citation.protocol)) throw Error('Published background URL mismatch');
        return { ...identity, kind: 'background', label: record.label, quote: record.summary.trim(),
            evidence: record.original_excerpt, original: record.original_excerpt, contentHash: record.source_sha256 };
    }
    if (!record || record.id !== identity.id || record.type !== 'verse'
        || record.collection !== identity.collection || record.language !== lang
        || !['1.0', '1.0.0'].includes(record.schema_version)) throw Error('Published source metadata mismatch');
    const canonical = new URL(record.canonical_url);
    if (!['https:', 'http:'].includes(canonical.protocol) || canonical.pathname !== identity.url) throw Error('Published source URL mismatch');
    const quote = record.content?.literal_translation;
    if (typeof quote !== 'string' || !quote.trim() || typeof record.source?.text !== 'string'
        || !record.source.text.trim()) throw Error('Published source text is missing');
    const [kind, suffix] = [identity.localId.slice(0, identity.localId.lastIndexOf('-')),
        identity.localId.slice(identity.localId.lastIndexOf('-') + 1)];
    const hi = lang === 'hi', unit = UNITS[kind]?.[hi ? 1 : 0] || (hi ? 'पद' : 'Passage');
    const config = collections[identity.collection];
    const name = (hi ? config.name_hi : config.name_en) || config.name_en;
    const printed = record.source.printed_reference;
    let reference;
    if ((typeof printed === 'string' && printed.trim()) || (typeof printed === 'number' && Number.isFinite(printed))) {
        const number = String(printed).trim();
        reference = `${unit} ${hi ? number : number.replace(/[०-९]/gu, char => String(char.codePointAt(0) - 0x966))}`;
    }
    else if (/^[0-9]+$/u.test(suffix)) {
        // Chalisa's chaupai IDs are its conventional 1–40 numbering. Elsewhere,
        // identify a canonical entry without claiming it is a printed verse number.
        reference = `${unit}${identity.collection === 'hanuman-chalisa' ? '' : hi ? ' प्रविष्टि' : ' entry'} ${Number(suffix)}`;
    } else reference = `${suffix === 'opening' ? hi ? 'आरंभिक' : 'Opening' : hi ? 'समापन' : 'Closing'} ${unit}`;
    return { ...identity, label: `${name} · ${reference}`, quote: quote.trim(),
        original: record.source.text, contentHash: record.provenance?.content_sha256 || null };
}

export async function loadVerifiedSources(verses, collections, lang, fetchRecord, cache = new Map()) {
    const failed = [];
    const loaded = await Promise.all(verses.map(async verse => {
        let identity;
        try {
            identity = sourceIdentity(verse, collections);
            const key = `${lang}/${identity.id}`;
            const path = identity.type === 'background'
                ? `/assets/data/background/${lang}/${identity.collection}/${identity.localId}.json`
                : `/content/v1/${lang}/verses/${identity.id}.json`;
            if (!cache.has(key)) cache.set(key, Promise.resolve().then(() => fetchRecord(path)));
            let record;
            try { record = await cache.get(key); }
            catch (error) { cache.delete(key); throw error; }
            return verifiedSource(verse, record, collections, lang);
        } catch {
            if (identity) cache.delete(`${lang}/${identity.id}`);
            failed.push(identity?.id || 'invalid-source');
            return null;
        }
    }));
    const seen = new Set();
    return { sources: loaded.filter(source => {
        if (!source || seen.has(source.id)) return false;
        seen.add(source.id);
        return true;
    }), failed };
}

export function candidateFromSourceId(id, collections) {
    if (typeof id !== 'string') return null;
    const parts = id.split('/');
    const background = parts[0] === 'background';
    const [key, localId, extra] = background ? parts.slice(1) : parts;
    const base = collections[key]?.permalink_base;
    if (!base || extra !== undefined || !localId) return null;
    const candidate = { collection: key, url: `${base}${localId}/` };
    try { return sourceIdentity(candidate, collections).id === id ? candidate : null; }
    catch { return null; }
}

export function parseSourceSelection(content, sources, limit) {
    const value = parseJsonObject(content);
    const reject = code => { const error = Error('Unverified source selection'); error.code = code; throw error; };
    if (Object.keys(value).join(',') !== 'source_ids' || !Array.isArray(value.source_ids)) reject('selection_schema');
    if (value.source_ids.length > limit) reject('selection_limit');
    if (new Set(value.source_ids).size !== value.source_ids.length) reject('selection_duplicates');
    if (value.source_ids.some(id => typeof id !== 'string' || !sources.some(source => source.id === id))) reject('selection_unknown_id');
    return value.source_ids.map(id => sources.find(source => source.id === id));
}

export function parseJsonObject(content) {
    if (typeof content !== 'string') throw Error('Expected JSON answer');
    let value;
    try { value = JSON.parse(content.trim().replace(/^```(?:json)?\s*\n([\s\S]*?)\n```$/iu, '$1')); }
    catch { const error = Error('Invalid JSON answer'); error.code = 'invalid_json'; throw error; }
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('Expected JSON object');
    return value;
}

export function parseGroundedAnswer(content, sources) {
    const answer = parseJsonObject(content);
    const keys = Object.keys(answer).sort().join(',');
    if (keys !== 'practices,reflection,source_ids,uncertainty' || !Array.isArray(answer.source_ids)
        || answer.source_ids.length > sources.length || new Set(answer.source_ids).size !== answer.source_ids.length
        || answer.source_ids.some(id => typeof id !== 'string' || !sources.some(source => source.id === id))
        || typeof answer.reflection !== 'string' || typeof answer.uncertainty !== 'string'
        || !Array.isArray(answer.practices) || answer.practices.length > 3
        || answer.practices.some(value => typeof value !== 'string' || !value.trim())
        || (answer.source_ids.length && !answer.reflection.trim())
        || (!answer.source_ids.length && (answer.reflection.trim() || answer.practices.length || !answer.uncertainty.trim()))) {
        const error = Error('Invalid grounded answer'); error.code = 'answer_schema'; throw error;
    }
    const prose = [answer.reflection, ...answer.practices, answer.uncertainty].join('\n');
    const claim = [answer.reflection, ...answer.practices].join('\n');
    const wordCount = prose.match(/\S+/gu)?.length || 0;
    const violations = [
        ['answer_length', wordCount > 150 || prose.length > 4000],
        ['answer_markup', /[<>\[\]]|https?:|www\./iu.test(prose)],
        ['answer_reference', REFERENCE_IN_PROSE.test(prose) || CANONICAL_ID_IN_PROSE.test(prose)
            || /background\/[a-z0-9-]+\/[a-z0-9-]+/iu.test(prose)],
        ['answer_known_claim', /birthright|divine consciousness|fear\s+(?:is|means)\s+(?:a\s+)?(?:distrust\s+(?:of|in)\s+God|(?:lack|absence)\s+of\s+faith)|डर\s+ईश्वर\s+के\s+प्रति\s+अविश्वास\s+है/iu.test(claim)]
    ];
    const violation = violations.find(([, matches]) => matches);
    if (violation) {
        const error = Error('Unverified reference, markup or unsupported claim');
        error.code = violation[0]; error.wordCount = wordCount; throw error;
    }
    return answer;
}

// Limited language/register hints customize only the neutral fallback, never retrieval.
function fallbackLanguage(lang, query) {
    const language = name => /^(?:hinglish|roman hindi)$/iu.test(name) ? 'hinglish'
        : /^hindi$/iu.test(name) ? 'hi' : 'en';
    const excluded = new Set();
    for (const match of query.matchAll(/\b(?:not|no|avoid)\s+(?:using\s+)?(roman hindi|hinglish|english|hindi)\b/giu)) {
        excluded.add(language(match[1]));
    }
    const requests = [];
    const request = /\b(?:(?:answer|reply|respond|explain|write|speak)\s+(?:only\s+)?in|use)\s+(roman hindi|hinglish|english|hindi)\b/giu;
    for (const match of query.matchAll(request)) {
        const target = language(match[1]);
        if (/(?:do not|don't|don’t|never|not)\s*$/iu.test(query.slice(0, match.index))) excluded.add(target);
        else requests.push(target);
    }
    const explicit = requests.filter(target => !excluded.has(target)).at(-1);
    if (explicit) return explicit;
    if (excluded.has('hinglish') || /[\u0900-\u097F]/u.test(query)) return lang;
    const words = new Set(query.toLowerCase().match(/[a-z]+/gu) || []);
    const cues = ['mujhe', 'mujhko', 'mera', 'meri', 'kaise', 'kya', 'kyun',
        'nahi', 'nahin', 'hai', 'hain', 'hoon', 'batao', 'bataiye', 'karun', 'chahiye', 'seekh', 'sakta', 'sakti'];
    // English "main" and "mere" may reinforce a cue, but cannot trigger a switch alone.
    const count = cues.filter(word => words.has(word)).length;
    return count > 0 && count + Number(words.has('main')) + Number(words.has('mere')) >= 2 ? 'hinglish' : lang;
}

export function unavailableAnswer(lang, query = '') {
    const language = fallbackLanguage(lang, query);
    if (language === 'hinglish') return { source_ids: [], reflection: '', practices: [],
        uncertainty: 'Diye gaye anshon se is sawal ka bharosemand jawab nahi mil raha. Kisi khaas pad ya prasang ke baare mein poochhein.' };
    return { source_ids: [], reflection: '', practices: [], uncertainty: language === 'hi'
        ? 'इन अंशों से उत्तर को विश्वसनीय रूप से जोड़ नहीं पाया। किसी खास पद या प्रसंग के बारे में पूछें।'
        : 'I couldn’t reliably connect an answer to these passages. Please ask about a specific verse or episode.' };
}
