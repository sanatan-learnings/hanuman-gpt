export async function readIntakeJson(request) {
  if (!request.headers.get('Content-Type')?.toLowerCase().startsWith('application/json') || !request.body) throw new SyntaxError('Invalid JSON body');
  const reader = request.body.getReader();
  const chunks = []; let length = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > 8192) { await reader.cancel(); const error = new Error('Request too large'); error.status = 413; throw error; }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(length); let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return JSON.parse(new TextDecoder().decode(bytes));
}

export function allowedIntakeOrigin(value) {
  try {
    const url = new URL(value);
    return url.origin === value && ((url.protocol === 'https:' &&
      (['hanumanji.ai', 'www.hanumanji.ai', 'hanuman-gpt.pages.dev'].includes(url.hostname) || /^[a-z0-9-]+\.hanuman-gpt\.pages\.dev$/.test(url.hostname))) ||
      (url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname)));
  } catch { return false; }
}

// Keep untrusted prose literal, including @mentions, rather than issue-body instructions.
export const literalIssueText = value => '<pre>' + value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/@/g, '＠') + '</pre>';

export async function verifyIntake(request, token, secret, action) {
  const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(10000),
    body: JSON.stringify({ secret, response: token, remoteip: request.headers.get('CF-Connecting-IP') })
  });
  const verification = response.ok ? await response.json() : null;
  return verification?.success === true && verification.action === action &&
    verification.hostname === new URL(request.headers.get('Origin')).hostname;
}
