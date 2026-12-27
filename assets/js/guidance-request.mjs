let turnstileScript;
function loadTurnstile() {
    if (window.turnstile) return Promise.resolve(window.turnstile);
    if (!turnstileScript) turnstileScript = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
        script.async = true;
        script.onload = () => window.turnstile ? resolve(window.turnstile) : reject(Error('Verification unavailable'));
        script.onerror = () => { turnstileScript = null; reject(Error('Verification unavailable')); };
        document.head.appendChild(script);
    });
    return turnstileScript;
}

export function initLimitRequestForm({ workerUrl, client, language }) {
    const details = document.getElementById('guidanceLimitRequest');
    const form = document.getElementById('guidanceLimitRequestForm');
    if (!details || !form) return { update() {} };
    const fieldset = form.querySelector('fieldset');
    const submit = form.querySelector('button[type="submit"]');
    const status = document.getElementById('guidanceLimitRequestStatus');
    let token = '', widget, pending = false, completed = false, enabledBefore, widgetLoading = false;
    let requestId;
    const say = (en, hi) => { status.textContent = language() === 'hi' ? hi : en; };
    const controls = () => {
        fieldset.disabled = pending || completed || !client.requestForm?.enabled;
        submit.disabled = fieldset.disabled || !token;
    };
    const verify = async () => {
        if (!details.open || !client.requestForm?.enabled || widget !== undefined || widgetLoading) return;
        widgetLoading = true;
        try {
            const turnstile = await loadTurnstile();
            widget = turnstile.render(document.getElementById('guidanceLimitRequestVerification'), {
                sitekey: client.requestForm.siteKey, action: 'guidance-limit-request',
                size: window.matchMedia('(max-width: 400px)').matches ? 'compact' : 'flexible',
                callback: value => { token = value; controls(); },
                'expired-callback': () => { token = ''; controls(); },
                'error-callback': () => { token = ''; controls(); say('Verification failed. Close and reopen the form to retry.', 'सत्यापन विफल हुआ। फिर प्रयास करने के लिए फ़ॉर्म बंद करके खोलें।'); }
            });
        } catch { say('Verification is unavailable. Close and reopen the form to retry.', 'सत्यापन उपलब्ध नहीं है। फिर प्रयास करने के लिए फ़ॉर्म बंद करके खोलें।'); }
        finally { widgetLoading = false; }
    };
    details.addEventListener('toggle', () => {
        if (details.open && widget !== undefined && !token) window.turnstile?.reset(widget);
        else void verify();
    });
    form.addEventListener('submit', async event => {
        event.preventDefault();
        if (pending || completed || !client.requestForm?.enabled || !token || !form.reportValidity()) return;
        const values = new FormData(form);
        pending = true;
        controls();
        say('Sending your request…', 'आपका अनुरोध भेजा जा रहा है…');
        requestId ||= crypto.randomUUID();
        try {
            const response = await fetch(new URL('/quota/requests', workerUrl), { method: 'POST', headers: client.headers(), signal: AbortSignal.timeout(30000),
                body: JSON.stringify({ type: 'guidance_limit_request', requestId,
                    limit: Number(values.get('limit')), durationDays: Number(values.get('durationDays')),
                    reason: values.get('reason'), email: values.get('email'), consent: values.get('consent') === 'on',
                    website: values.get('website'), turnstileToken: token }) });
            const result = await response.json();
            if (!response.ok) {
                if (response.status === 429) say('A request was already submitted recently. Please wait before sending another.', 'हाल ही में एक अनुरोध भेजा जा चुका है। दूसरा अनुरोध भेजने से पहले प्रतीक्षा करें।');
                else if (result.error?.type === 'request_uncertain') say('We could not confirm receipt. Please wait before submitting again.', 'अनुरोध की पुष्टि नहीं हो सकी। दोबारा भेजने से पहले प्रतीक्षा करें।');
                else say('Your request could not be confirmed. Please try again later.', 'आपके अनुरोध की पुष्टि नहीं हो सकी। कृपया बाद में फिर प्रयास करें।');
                return;
            }
            if (result.receipt !== requestId) throw Error('Invalid receipt');
            completed = true;
            form.reset();
            fieldset.hidden = true;
            say('Your request was sent for review. Approval is manual. Use “Check allowance” later to see any change.', 'आपका अनुरोध समीक्षा के लिए भेज दिया गया है। स्वीकृति मैन्युअल है। बदलाव देखने के लिए बाद में “दैनिक सीमा जाँचें” दबाएँ।');
        } catch { say('We could not confirm receipt. Please wait before submitting again.', 'अनुरोध की पुष्टि नहीं हो सकी। दोबारा भेजने से पहले प्रतीक्षा करें।'); }
        finally {
            pending = false;
            token = '';
            if (widget !== undefined) window.turnstile?.reset(widget);
            controls();
        }
    });
    return { update() {
        const enabled = !!client.requestForm?.enabled;
        if (enabled !== enabledBefore) {
            if (!enabled) say('Limit requests are temporarily unavailable. Please check again later.', 'सीमा बढ़ाने के अनुरोध अभी उपलब्ध नहीं हैं। कृपया बाद में फिर जाँचें।');
            else { status.textContent = ''; void verify(); }
            enabledBefore = enabled;
        }
        controls();
    } };
}
