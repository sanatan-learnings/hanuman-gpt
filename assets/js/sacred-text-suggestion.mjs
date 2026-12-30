import { loadTurnstile } from './turnstile.mjs';

const panel = document.getElementById('sacredTextSuggestion');
const toggle = document.getElementById('suggestionToggle');
const form = document.getElementById('sacredTextSuggestionForm');
const fields = form.querySelector('fieldset');
const attributionField = document.getElementById('suggestionAttributionField');
const submit = form.querySelector('button[type="submit"]');
const status = document.getElementById('suggestionStatus');
const fallback = document.getElementById('suggestionFallback');
const language = () => window.getCurrentLanguage?.() || 'en';

let widget, token = '', requestId, loading = false, pending = false, complete = false;

function say(en, hi) {
    status.textContent = language() === 'hi' ? hi : en;
}

function updateControls() {
    fields.disabled = pending || complete;
    submit.disabled = fields.disabled || !token;
}

function send(body) {
    if (!panel.dataset.workerUrl) throw Error('Suggestion endpoint unavailable');
    return fetch(new URL('/sacred-text-suggestions', panel.dataset.workerUrl), {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body), signal: AbortSignal.timeout(30000)
    });
}

async function loadForm() {
    if (loading || complete) return;
    if (widget !== undefined) {
        if (!token && !pending) window.turnstile.reset(widget);
        return;
    }
    loading = true;
    fallback.hidden = true;
    say('Loading the suggestion form…', 'सुझाव फ़ॉर्म लोड हो रहा है…');
    try {
        const response = await send({ type: 'config' });
        const config = response.ok ? await response.json() : null;
        if (!config?.enabled || !config.siteKey) throw Error('Suggestions unavailable');
        attributionField.hidden = config.supportsAttribution !== true;

        const turnstile = await loadTurnstile();
        widget = turnstile.render(document.getElementById('suggestionVerification'), {
            sitekey: config.siteKey, action: 'sacred-text-suggestion',
            size: window.matchMedia('(max-width: 400px)').matches ? 'compact' : 'flexible',
            callback: value => {
                token = value;
                if (!fallback.hidden) status.textContent = '';
                fallback.hidden = true;
                updateControls();
            },
            'expired-callback': () => { token = ''; updateControls(); },
            'error-callback': () => {
                token = '';
                updateControls();
                fallback.hidden = false;
                say('Verification is unavailable. Reopen the form to try again.', 'सत्यापन उपलब्ध नहीं है। फिर से प्रयास करने के लिए फ़ॉर्म दोबारा खोलें।');
            }
        });
        fields.hidden = false;
        updateControls();
        if (fallback.hidden) status.textContent = '';
    } catch {
        fallback.hidden = false;
        say('The form is temporarily unavailable.', 'फ़ॉर्म अभी उपलब्ध नहीं है।');
    } finally {
        loading = false;
    }
}

toggle.addEventListener('click', () => {
    const open = panel.hidden;
    panel.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    if (open) void loadForm();
});
toggle.hidden = false;

form.addEventListener('submit', async event => {
    event.preventDefault();
    if (pending || complete || !token || !form.reportValidity()) return;
    const values = new FormData(form);
    const attribution = attributionField.hidden ? '' : values.get('attribution').trim();
    pending = true;
    updateControls();
    say('Sending your suggestion…', 'आपका सुझाव भेजा जा रहा है…');
    requestId ||= crypto.randomUUID();
    try {
        const response = await send({
            type: 'suggestion', requestId,
            name: values.get('name'), language: values.get('language'), source: values.get('source'),
            ...(attribution ? { attribution } : {}),
            consent: values.get('consent') === 'on', website: values.get('website'), turnstileToken: token
        });
        const result = await response.json();
        if (response.ok && result.receipt === requestId) {
            complete = true;
            form.reset();
            fields.hidden = true;
            say('Suggestion sent. Thank you!', 'सुझाव भेज दिया गया। धन्यवाद!');
        } else if (response.status === 429) {
            say('A suggestion was sent recently. Please try again later.', 'हाल ही में एक सुझाव भेजा गया था। कृपया बाद में फिर प्रयास करें।');
        } else if (result.error?.type === 'verification_failed') {
            say('Please complete verification again.', 'कृपया फिर से सत्यापन करें।');
        } else {
            say('We couldn’t confirm your suggestion. Please try again later.', 'आपके सुझाव की पुष्टि नहीं हो सकी। कृपया बाद में फिर प्रयास करें।');
        }
    } catch {
        say('We couldn’t confirm your suggestion. Please try again later.', 'आपके सुझाव की पुष्टि नहीं हो सकी। कृपया बाद में फिर प्रयास करें।');
    } finally {
        pending = false;
        token = '';
        if (complete) window.turnstile.remove(widget);
        else window.turnstile.reset(widget);
        updateControls();
    }
});
