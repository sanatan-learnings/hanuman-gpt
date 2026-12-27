const BROWSER_KEY = 'guidance-browser-id';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export class GuidanceQuotaClient {
    constructor({ url, storage, crypto, fetch, onChange = () => {}, now = Date.now }) {
        Object.assign(this, { url, storage, crypto, fetch, onChange, now });
        this.quota = null;
        this.offset = 0;
        this.lastRefresh = 0;
        this.unavailable = false;
    }

    headers() {
        // Re-read for tabs opened concurrently; storage events converge on the saved ID.
        let id = this.storage.getItem(BROWSER_KEY);
        if (!UUID.test(id)) {
            id = this.crypto.randomUUID();
            this.storage.setItem(BROWSER_KEY, id);
        }
        return { 'Content-Type': 'application/json', 'X-Guidance-Browser': id };
    }

    get blocked() {
        return !this.quota || this.unavailable || (this.quota.limit !== null && this.quota.remaining <= 0);
    }

    get serverNow() { return this.now() + this.offset; }

    accept(quota, syncClock = true) {
        if (this.quota && quota.serverNow < this.quota.serverNow) return;
        this.quota = quota;
        if (syncClock) this.offset = quota.serverNow - this.now();
        this.unavailable = false;
        this.onChange();
    }

    readResponse(response) {
        const value = response.headers.get('X-Guidance-Quota');
        // Admission headers precede potentially slow provider calls. Only the status
        // endpoint provides a useful clock sample; preserve its offset here.
        if (value) this.accept(JSON.parse(value), false);
    }

    async refresh() {
        if (this.pending) return this.pending;
        this.lastRefresh = this.now();
        this.pending = (async () => {
            try {
                const response = await this.fetch(this.url, { method: 'POST', headers: this.headers(),
                    body: JSON.stringify({ type: 'guidance_quota' }), signal: AbortSignal.timeout(10000) });
                if (!response.ok) throw new Error('Quota status unavailable');
                const { quota, requestForm } = await response.json();
                this.requestForm = requestForm;
                this.accept(quota);
            } catch {
                this.unavailable = true;
                this.onChange();
            }
        })();
        try { await this.pending; } finally { this.pending = null; }
    }

    tick() {
        this.onChange();
        const expired = this.quota && (this.quota.resetAt <= this.serverNow ||
            (this.quota.exceptionExpiresAt && this.quota.exceptionExpiresAt <= this.serverNow));
        // Poll to pick up grants/revocations even while blocked, with backoff on failures.
        if (this.now() - this.lastRefresh >= (expired ? 5000 : 30000)) void this.refresh();
    }

    message(lang) {
        const hi = lang === 'hi';
        if (this.unavailable) return hi ? 'दैनिक सीमा की जानकारी उपलब्ध नहीं है। कृपया फिर जाँचें।' : 'Daily allowance unavailable. Please check again.';
        if (!this.quota) return hi ? 'दैनिक सीमा जाँची जा रही है…' : 'Checking daily allowance…';
        const q = this.quota;
        if (q.limit === null) return hi ? 'दैनिक प्रश्नों की कोई सीमा नहीं है।' : 'Unlimited daily questions.';
        if (q.resetAt <= this.serverNow) return hi ? 'दैनिक सीमा फिर जाँची जा रही है…' : 'Checking the new daily allowance…';
        const seconds = Math.max(0, Math.ceil((q.resetAt - this.serverNow) / 1000));
        const timer = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
            .map(value => String(value).padStart(2, '0')).join(':');
        return q.remaining > 0
            ? (hi ? `आज ${q.limit} में से ${q.remaining} प्रश्न शेष हैं। सीमा 00:00 UTC पर रीसेट होगी।`
                : `${q.remaining} of ${q.limit} questions remaining today. Resets at 00:00 UTC.`)
            : (hi ? `आज की सीमा पूरी हो गई। ${timer} में फिर प्रयास करें।`
                : `Daily limit reached. Try again in ${timer}.`);
    }
}
