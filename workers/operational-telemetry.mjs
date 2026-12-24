import { validateBrowserEvent } from '../assets/js/operational-events.mjs';

export function writeOperationalEvent(event) {
    try { console.log(event); } catch { /* Do not fail a request when logging fails. */ }
}

// Separate from inference limits. Bounded, best-effort per-isolate abuse control.
const clients = new Map();
function allowReport(key, now = Date.now()) {
    let entry = clients.get(key);
    if (!entry || entry.until <= now) {
        for (const [id, item] of clients) if (item.until <= now) clients.delete(id);
        if (clients.size >= 1024 && !clients.has(key)) return false;
        entry = { count: 0, until: now + 60000 };
        clients.set(key, entry);
    }
    return ++entry.count <= 60;
}

function allowedOrigin(request) {
    const origin = request.headers.get('Origin');
    if (!origin) return false;
    if (origin === 'https://hanumanji.ai' || origin === 'https://hanuman-gpt.pages.dev' || /^https:\/\/[a-z0-9-]+\.hanuman-gpt\.pages\.dev$/.test(origin)) return true;
    const host = new URL(request.url).hostname;
    return ['localhost', '127.0.0.1'].includes(host) && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
}

async function boundedJson(request) {
    if (!request.headers.get('Content-Type')?.toLowerCase().startsWith('application/json')) throw Error('Invalid content type');
    if (Number(request.headers.get('Content-Length')) > 2048 || !request.body) throw Error('Invalid length');
    const reader = request.body.getReader();
    const chunks = []; let size = 0;
    try {
        while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            size += value.byteLength;
            if (size > 2048) { await reader.cancel(); throw Error('Invalid length'); }
            chunks.push(value);
        }
    } finally { reader.releaseLock(); }
    const bytes = new Uint8Array(size); let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    return JSON.parse(new TextDecoder().decode(bytes));
}

export async function handleTelemetry(request, providers) {
    const origin = request.headers.get('Origin');
    const headers = { 'Access-Control-Allow-Origin': origin || 'null', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type', 'Cache-Control': 'no-store', Vary: 'Origin' };
    if (!allowedOrigin(request)) return new Response(null, { status: 403 });
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (request.method === 'GET') return Response.json({ operational_telemetry: 1 }, { headers });
    if (request.method !== 'POST') return new Response(null, { status: 405, headers });
    if (!allowReport(request.headers.get('CF-Connecting-IP') || 'local')) return new Response(null, { status: 429, headers });
    try {
        const safe = validateBrowserEvent(await boundedJson(request), providers);
        writeOperationalEvent(safe);
        return new Response(null, { status: 204, headers });
    } catch { return new Response(null, { status: 400, headers }); }
}
