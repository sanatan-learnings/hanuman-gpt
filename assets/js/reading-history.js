const KEY = 'hanuman-reading-history-v1';

export function parseReadingHistory(raw) {
    try {
        const value = JSON.parse(raw);
        if (!value || typeof value.path !== 'string' || value.path.length > 500 || !value.path.startsWith('/') || value.path.startsWith('//') || /[?#\\]/.test(value.path)) return null;
        if (!['en', 'hi'].includes(value.lang)) return null;
        return { path: value.path, lang: value.lang, hash: typeof value.hash === 'string' && /^#[a-zA-Z0-9-]{1,100}$/.test(value.hash) ? value.hash : '' };
    } catch { return null; }
}

export function resolveReading(history, manifest) {
    if (!history || manifest?.version !== 1 || !Object.hasOwn(manifest.readings || {}, history.path)) return null;
    const entry = manifest.readings[history.path];
    if (entry.path !== history.path || typeof entry.title_en !== 'string' || !entry.title_en.trim()) return null;
    const lang = entry.english_only ? 'en' : history.lang;
    return { href: entry.path + '?lang=' + lang + history.hash, lang, entry };
}

export async function initReadingHistory(doc = document, win = window) {
    let storage;
    try { storage = win.localStorage; } catch { return; }
    const current = doc.querySelector('[data-reading-page]');
    if (current) {
        try {
            const entry = JSON.parse(current.textContent);
            const savePosition = () => {
                try {
                    const requested = new URL(win.location.href).searchParams.get('lang') || storage.getItem('preferredLanguage') || 'en';
                    // The Hindi guide notice is not an English chapter reading session.
                    if (entry.english_only && requested === 'hi') return;
                    storage.setItem(KEY, JSON.stringify({ path: entry.path, lang: requested === 'hi' ? 'hi' : 'en', hash: win.location.hash }));
                } catch { /* Reading remains available when storage is blocked or full. */ }
            };
            savePosition();
            win.addEventListener('hashchange', savePosition);
        } catch { /* Ignore malformed reading-page metadata. */ }
        return;
    }
    const container = doc.querySelector('[data-continue-reading]');
    if (!container) return;
    let history;
    try { history = parseReadingHistory(storage.getItem(KEY)); } catch { return; }
    if (!history) return;
    try {
        const response = await win.fetch(doc.querySelector('[data-reading-manifest]').dataset.readingManifest);
        if (!response.ok) return;
        const resolved = resolveReading(history, await response.json());
        if (!resolved) { storage.removeItem(KEY); return; }
        const interfaceLang = new URL(win.location.href).searchParams.get('lang') || storage.getItem('preferredLanguage') || 'en';
        const locale = interfaceLang === 'hi' ? 'hi' : 'en';
        const link = container.querySelector('[data-resume-link]');
        link.setAttribute('href', resolved.href);
        link.setAttribute('data-fixed-lang', resolved.lang);
        container.querySelector('[data-resume-title]').textContent = resolved.entry['title_' + resolved.lang] || resolved.entry.title_en;
        container.querySelector('[data-resume-context]').textContent = (resolved.entry['context_' + locale] || resolved.entry.context_en || '') + (resolved.entry.english_only && locale === 'hi' ? ' · अंग्रेज़ी में' : '');
        container.querySelector('[data-clear-reading]').addEventListener('click', () => {
            try { storage.removeItem(KEY); } catch { /* Hide the control even if storage becomes unavailable. */ }
            container.hidden = true;
            doc.querySelector('[data-reading-status]').textContent = locale === 'hi' ? 'पढ़ने का इतिहास मिटा दिया गया।' : 'Reading history cleared.';
            doc.querySelector('#home-start-heading')?.focus();
        });
        container.hidden = false;
    } catch { /* A missing manifest or unavailable storage must not interrupt the homepage. */ }
}

if (typeof document !== 'undefined') document.addEventListener('DOMContentLoaded', () => initReadingHistory());
