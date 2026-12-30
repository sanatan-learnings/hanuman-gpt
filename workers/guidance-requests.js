import { UUID, callQuota } from './guidance-quota.js';
import { allowedIntakeOrigin, literalIssueText, verifyIntake } from './request-intake.js';

const REPOSITORY = 'sanatan-learnings/hanuman-gpt-support';
const githubHeaders = env => ({ Accept: 'application/vnd.github+json', Authorization: `Bearer ${env.GUIDANCE_REQUESTS_GITHUB_TOKEN}`,
  'Content-Type': 'application/json', 'User-Agent': 'hanuman-guidance-support', 'X-GitHub-Api-Version': '2022-11-28' });
const error = (message, status, type = 'invalid_request_error') => Response.json({ error: { message, type } }, { status });

export function requestConfiguration(env) {
  const enabled = !!(env.GUIDANCE_REQUESTS_GITHUB_TOKEN && env.GUIDANCE_REQUESTS_TURNSTILE_SECRET && env.GUIDANCE_REQUESTS_TURNSTILE_SITE_KEY);
  return { enabled, siteKey: enabled ? env.GUIDANCE_REQUESTS_TURNSTILE_SITE_KEY : null };
}

export async function handleLimitRequest(request, body, env, key, stub) {
  const origin = request.headers.get('Origin');
  if (!allowedIntakeOrigin(origin)) return error('Submit this request from the Guidance page.', 403, 'invalid_origin');
  if (!requestConfiguration(env).enabled) return error('Limit requests are temporarily unavailable.', 503, 'configuration_error');
  const fields = ['type', 'requestId', 'limit', 'durationDays', 'reason', 'consent', 'turnstileToken', 'website'];
  if (Object.keys(body).some(field => !fields.includes(field)) || !UUID.test(body.requestId) ||
      ![10, 20, 50].includes(body.limit) || ![1, 7, 30].includes(body.durationDays) || body.consent !== true ||
      typeof body.reason !== 'string' || body.reason.trim().length < 10 || body.reason.length > 500 || /[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(body.reason) ||
      typeof body.turnstileToken !== 'string' || !body.turnstileToken || body.turnstileToken.length > 2048 || body.website) {
    return error('Check the requested limit, duration, reason and verification.', 400);
  }
  try {
    if (!await verifyIntake(request, body.turnstileToken, env.GUIDANCE_REQUESTS_TURNSTILE_SECRET, 'guidance-limit-request')) {
      return error('Please complete verification again.', 400, 'verification_failed');
    }
  } catch { return error('Verification is unavailable. Please try again.', 503, 'verification_unavailable'); }

  const headers = githubHeaders(env);
  // Check visibility on every submission: request details must never be posted publicly.
  try {
    const response = await fetch(`https://api.github.com/repos/${REPOSITORY}`, { headers, signal: AbortSignal.timeout(10000) });
    if (!response.ok || (await response.json()).private !== true) return error('The private support queue is unavailable.', 503, 'configuration_error');
  } catch { return error('The private support queue is unavailable.', 503, 'configuration_error'); }

  const reservation = await callQuota(stub, { action: 'request-reserve', id: body.requestId });
  const state = await reservation.json();
  if (!reservation.ok) return Response.json(state, { status: reservation.status,
    headers: { 'Retry-After': String(Math.max(1, Math.ceil((state.retryAt - Date.now()) / 1000))) } });
  if (state.receipt) return Response.json({ receipt: state.receipt, duplicate: true });
  const issue = {
    title: `Guidance daily-limit request: ${body.limit}/day for ${body.durationDays} days`,
    body: `## Guidance limit request\n\nRequest ID: \`${body.requestId}\`\n\nSupport ID: \`${key}\`\n\nRequested daily limit: **${body.limit}**\n\nRequested duration: **${body.durationDays} days**\n\n### Reason\n${literalIssueText(body.reason.trim())}\n\nSubmitted through the Guidance form. Review and approve manually; this request grants no access. Keep these request details in the private support repository.`
  };
  let response;
  try {
    response = await fetch(`https://api.github.com/repos/${REPOSITORY}/issues`, {
      method: 'POST', headers, body: JSON.stringify(issue), signal: AbortSignal.timeout(15000)
    });
  } catch {
    // GitHub may have created the issue even if its response was lost. Do not post it twice.
    return error('We could not confirm receipt. Please wait before submitting another request.', 503, 'request_uncertain');
  }
  if (response.status !== 201) {
    if (response.status >= 400 && response.status < 500) await callQuota(stub, { action: 'request-fail', id: body.requestId });
    return error('We could not confirm receipt. Please try again later.', 503, 'request_unavailable');
  }
  // A confirmed creation is enough: no need to relay or store GitHub's private issue URL/body.
  await callQuota(stub, { action: 'request-complete', id: body.requestId });
  return Response.json({ receipt: body.requestId }, { status: 201 });
}
