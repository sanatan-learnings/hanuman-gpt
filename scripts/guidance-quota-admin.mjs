#!/usr/bin/env node
// Credentials come from the environment, never command-line arguments or output.
const usage = `Usage: node scripts/guidance-quota-admin.mjs inspect|set|revoke --url WORKER_URL --key SUPPORT_ID
  set: --limit 20|unlimited --reason "Reason" [--expires ISO_TIMESTAMP]
  revoke: --reason "Reason"
Requires GUIDANCE_QUOTA_ADMIN_TOKEN in the environment.`;

async function main() {
    const [action, ...args] = process.argv.slice(2);
    if (action === '--help') { console.log(usage); return; }
    if (!['inspect', 'set', 'revoke'].includes(action) || args.length % 2) throw Error(usage);
    const options = {};
    for (let i = 0; i < args.length; i += 2) {
        if (!['--url', '--key', '--limit', '--reason', '--expires'].includes(args[i]) || options[args[i]] !== undefined) throw Error(usage);
        options[args[i]] = args[i + 1];
    }
    const token = process.env.GUIDANCE_QUOTA_ADMIN_TOKEN;
    if (!token) throw Error('Set GUIDANCE_QUOTA_ADMIN_TOKEN in the environment.');
    const url = new URL('/quota/admin', options['--url']);
    if (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['127.0.0.1', 'localhost'].includes(url.hostname))) {
        throw Error('Use HTTPS or localhost.');
    }
    const body = { action, key: options['--key'], reason: options['--reason'] };
    if (action === 'set') {
        body.limit = options['--limit'] === 'unlimited' ? null : Number(options['--limit']);
        if (options['--expires']) body.expiresAt = Date.parse(options['--expires']);
        if ((body.limit !== null && (!Number.isSafeInteger(body.limit) || body.limit < 1 || body.limit > 100000)) ||
            (options['--expires'] && (!Number.isFinite(body.expiresAt) || body.expiresAt <= Date.now()))) throw Error(usage);
    }
    if (!/^[a-f0-9]{64}$/.test(body.key) || (action !== 'inspect' && (!body.reason?.trim() || body.reason.length > 300))) throw Error(usage);
    const response = await fetch(url, { method: 'POST', headers: {
        'Content-Type': 'application/json', Authorization: `Bearer ${token}`
    }, body: JSON.stringify(body), signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw Error(`Admin operation failed (HTTP ${response.status}).`);
    console.log(JSON.stringify(await response.json(), null, 2));
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
