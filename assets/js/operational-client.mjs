import { validateBrowserEvent } from './operational-events.mjs';

// Best effort; no storage, visitor IDs, retry loop or dependency on delivery.
export function createBrowserReporter({ enabled, workerUrl, providers, send = globalThis.fetch, maxEvents = 60 }) {
    let remaining = maxEvents;
    let ready;
    return event => {
        if (!enabled || !workerUrl || remaining <= 0) return;
        try {
            const { schema_version, source, ...payload } = validateBrowserEvent(event, providers);
            const endpoint = new URL(workerUrl);
            endpoint.pathname = '/telemetry';
            endpoint.search = '';
            endpoint.hash = '';
            const options = { mode: 'cors', credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer' };
            remaining--;
            // A legacy Worker rejects GET before its inference limiter. Never POST
            // telemetry to it: it would count the report as an inference request.
            ready ??= Promise.resolve().then(() => send(endpoint.href, {
                ...options, method: 'GET', signal: AbortSignal.timeout(2000)
            })).then(async response => response.ok && (await response.json()).operational_telemetry === 1).catch(() => false);
            ready.then(supported => {
                if (!supported) return;
                return send(endpoint.href, {
                    ...options, method: 'POST', keepalive: true,
                    headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
                    signal: AbortSignal.timeout(2000)
                });
            }).catch(() => {});
        } catch { /* Observability must not affect reading or guidance. */ }
    };
}
