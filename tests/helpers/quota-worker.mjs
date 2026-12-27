import worker from '../../workers/cloudflare-worker.js';
import { GuidanceQuota } from '../../workers/guidance-quota.js';

// Serialized, persistent test storage. Production atomicity is supplied by DO transactions.
export class MemoryStorage {
    data = new Map();
    tail = Promise.resolve();
    async get(key) { return structuredClone(this.data.get(key)); }
    async put(key, value) { this.data.set(key, structuredClone(value)); }
    async delete(keys) { for (const key of Array.isArray(keys) ? keys : [keys]) this.data.delete(key); }
    async setAlarm(at) { this.alarmAt = at; }
    async getAlarm() { return this.alarmAt || null; }
    async list({ prefix, end, limit = 1000 }) {
        return new Map([...this.data].filter(([key]) => key.startsWith(prefix) && (!end || key < end)).sort().slice(0, limit));
    }
    transaction(callback) {
        const task = this.tail.then(() => callback(this));
        this.tail = task.catch(() => {});
        return task;
    }
}

export function quotaEnvironment() {
    const stores = new Map(), objects = new Map();
    const namespace = {
        idFromName: name => name,
        get(name) {
            if (!stores.has(name)) stores.set(name, new MemoryStorage());
            if (!objects.has(name)) objects.set(name, new GuidanceQuota({ storage: stores.get(name) }));
            return objects.get(name);
        }
    };
    return { GUIDANCE_QUOTA: namespace, GUIDANCE_QUOTA_SECRET: 'test-quota-secret',
        GUIDANCE_QUOTA_ADMIN_TOKEN: 'test-admin-secret', stores, objects };
}

// Existing provider tests exercise their original behavior through the required quota gate.
const env = quotaEnvironment();
export const workerWithQuota = {
    async fetch(request, credentials) {
        if (new URL(request.url).pathname === '/telemetry' || request.method !== 'POST') return worker.fetch(request, { ...env, ...credentials });
        let body = await request.text();
        try {
            const parsed = JSON.parse(body);
            if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) body = JSON.stringify({ ...parsed, questionId: crypto.randomUUID() });
        } catch { /* Preserve malformed input for validation tests. */ }
        const headers = new Headers(request.headers);
        headers.set('X-Guidance-Browser', crypto.randomUUID());
        return worker.fetch(new Request(request.url, { method: request.method, headers,
            body }), { ...env, ...credentials });
    }
};
