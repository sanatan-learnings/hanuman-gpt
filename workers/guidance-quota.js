// One Durable Object per opaque browser/IP key. No prompts, IPs or answers are stored.
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DAY = 86400000;
const dayAt = now => new Date(now).toISOString().slice(0, 10);

export class GuidanceQuota {
  constructor(ctx) { this.storage = ctx.storage; }

  async fetch(request) {
    const body = await request.json();
    const now = Date.now();
    const day = dayAt(now);
    const resetAt = (Math.floor(now / DAY) + 1) * DAY;
    const result = await this.storage.transaction(async storage => {
      let exception = await storage.get('exception');
      let audit = (await storage.get('audit') || []).filter(entry => entry.at > now - 30 * DAY);
      let auditChanged = false;
      if (exception?.expiresAt && exception.expiresAt <= now) {
        audit.push({ action: 'expire', at: now, reason: exception.reason });
        auditChanged = true;
        await storage.delete('exception');
        exception = undefined;
      }
      if (body.action === 'set' || body.action === 'revoke') {
        const previousLimit = exception ? exception.limit : 5;
        if (body.action === 'set') {
          exception = { limit: body.limit, reason: body.reason, createdAt: now, expiresAt: body.expiresAt || null };
          await storage.put('exception', exception);
        } else {
          exception = undefined;
          await storage.delete('exception');
        }
        audit.push({ action: body.action, at: now, reason: body.reason,
          previousLimit, limit: exception ? exception.limit : 5, expiresAt: exception?.expiresAt || null });
        auditChanged = true;
      }
      if (auditChanged) await storage.put('audit', audit.slice(-100));
      let used = await storage.get(`d:${day}`) || 0;
      const limit = exception ? exception.limit : 5; // null means unlimited
      const quota = () => ({ limit, used, remaining: limit === null ? null : Math.max(0, limit - used),
        resetAt, serverNow: now, exceptionExpiresAt: exception?.expiresAt || null });
      if (body.action !== 'consume') return { quota: quota(), exception, ...(body.action === 'inspect' ? { audit } : {}) };
      const questionDay = body.questionDay ?? day;
      if (!UUID.test(body.questionId) || !['embedding', 'rerank', 'chat'].includes(body.phase) ||
          ![day, dayAt(now - DAY)].includes(questionDay)) {
        return { status: 400, error: { type: 'invalid_request_error', message: 'Invalid question ID or phase.' }, quota: quota() };
      }
      const questionKey = `q:${questionDay}:${body.questionId}`;
      const question = await storage.get(questionKey);
      if (!question && questionDay !== day) {
        return { status: 409, error: { type: 'duplicate_question', message: 'This question has expired. Start a new question to retry.' }, quota: quota() };
      }
      if (question?.[body.phase] || (body.phase === 'rerank' && question?.chat)) {
        return { status: 409, error: { type: 'duplicate_question', message: 'This question stage was already submitted. Start a new question to retry.' }, quota: quota() };
      }
      // Admitted questions may finish ranking and answering even at the daily limit.
      if (!question && limit !== null && used >= limit) {
        return { status: 429, error: { type: 'daily_quota_exceeded', message: 'Daily Guidance limit reached.' }, quota: quota() };
      }
      if (!question) { used++; await storage.put(`d:${day}`, used); }
      await storage.put(questionKey, { ...question, [body.phase]: true });
      return { quota: quota() };
    });
    if (result.quota.used || result.quota.exceptionExpiresAt || ['set', 'revoke'].includes(body.action)) {
      const next = Math.min(resetAt, result.quota.exceptionExpiresAt || resetAt);
      const scheduled = await this.storage.getAlarm();
      if (!scheduled || next < scheduled) await this.storage.setAlarm(next);
    }
    return Response.json(result, { status: result.status || 200 });
  }

  async alarm() {
    const now = Date.now(), day = dayAt(now);
    await this.storage.transaction(async storage => {
      // Keep yesterday's stage flags so a question spanning midnight counts once.
      for (const prefix of ['q:', 'd:']) {
        while (true) {
          const keys = await storage.list({ prefix, end: `${prefix}${prefix === 'q:' ? dayAt(now - DAY) : day}`, limit: 1000 });
          if (!keys.size) break;
          await storage.delete([...keys.keys()]);
        }
      }
      const exception = await storage.get('exception');
      const audit = (await storage.get('audit') || []).filter(entry => entry.at > now - 30 * DAY);
      if (exception?.expiresAt && exception.expiresAt <= now) {
        audit.push({ action: 'expire', at: now, reason: exception.reason });
        await storage.delete('exception');
      }
      if (audit.length) await storage.put('audit', audit.slice(-100));
      else await storage.delete('audit');
      const next = Math.min(await storage.get(`d:${day}`) ? (Math.floor(now / DAY) + 1) * DAY : Infinity,
        (await storage.list({ prefix: 'q:', limit: 1 })).size ? (Math.floor(now / DAY) + 1) * DAY : Infinity,
        exception?.expiresAt > now ? exception.expiresAt : Infinity,
        ...audit.map(entry => entry.at + 30 * DAY));
      if (Number.isFinite(next)) await storage.setAlarm(next);
    });
  }
}

export async function quotaKey(browserId, ip, secret) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(JSON.stringify([browserId, ip])));
  return Array.from(new Uint8Array(signature), byte => byte.toString(16).padStart(2, '0')).join('');
}

export function quotaStub(env, key) {
  return env.GUIDANCE_QUOTA.get(env.GUIDANCE_QUOTA.idFromName(key));
}

export function callQuota(stub, body) {
  return stub.fetch(new Request('https://quota.internal/', { method: 'POST', body: JSON.stringify(body) }));
}
