import { UUID, callQuota, quotaKey, quotaStub } from './guidance-quota.js';
import { allowedIntakeOrigin, literalIssueText, verifyIntake } from './request-intake.js';

const REPOSITORY = 'https://api.github.com/repos/sanatan-learnings/hanuman-gpt';
const ACTION = 'sacred-text-suggestion';
const error = (status, type) => Response.json({ error: { type } }, { status });
const textField = (value, max) => typeof value === 'string' && value.length <= max && !/[\x00-\x1f\x7f]/u.test(value);

export async function handleSacredTextSuggestion(request, body, env) {
  if (!allowedIntakeOrigin(request.headers.get('Origin'))) return error(403, 'invalid_origin');

  const enabled = !!(env.SACRED_TEXT_SUGGESTIONS_GITHUB_TOKEN && env.GUIDANCE_REQUESTS_TURNSTILE_SECRET &&
    env.GUIDANCE_REQUESTS_TURNSTILE_SITE_KEY && env.GUIDANCE_QUOTA && env.GUIDANCE_QUOTA_SECRET);
  if (body.type === 'config' && Object.keys(body).length === 1) {
    return Response.json({ enabled, siteKey: enabled ? env.GUIDANCE_REQUESTS_TURNSTILE_SITE_KEY : null, supportsAttribution: enabled });
  }
  if (!enabled) return error(503, 'configuration_error');

  const ip = request.headers.get('CF-Connecting-IP');
  const fields = ['type', 'requestId', 'name', 'language', 'source', 'attribution', 'consent', 'turnstileToken', 'website'];
  if (!ip || body.type !== 'suggestion' || Object.keys(body).some(field => !fields.includes(field)) ||
      typeof body.requestId !== 'string' || !UUID.test(body.requestId) || body.consent !== true || body.website ||
      !textField(body.name, 100) || !body.name.trim() || !textField(body.language, 60) || !textField(body.source, 400) ||
      (body.attribution !== undefined && !textField(body.attribution, 80)) ||
      typeof body.turnstileToken !== 'string' || !body.turnstileToken || body.turnstileToken.length > 2048) {
    return error(400, 'invalid_request_error');
  }

  try {
    if (!await verifyIntake(request, body.turnstileToken, env.GUIDANCE_REQUESTS_TURNSTILE_SECRET, ACTION)) {
      return error(400, 'verification_failed');
    }
  } catch {
    return error(503, 'verification_unavailable');
  }

  // Reserve one submission per trusted IP per day, separately from Guidance.
  const key = await quotaKey(ACTION, ip, env.GUIDANCE_QUOTA_SECRET);
  const stub = quotaStub(env, key);
  const reservation = await callQuota(stub, { action: 'request-reserve', id: body.requestId });
  const state = await reservation.json();
  if (!reservation.ok) return error(reservation.status, state.error?.type);
  if (state.receipt) return Response.json({ receipt: state.receipt });

  const name = body.name.trim();
  const attribution = body.attribution?.trim();
  const issue = {
    title: `Sacred text suggestion: ${name.replaceAll('@', '＠')}`,
    body: `Submitted through the Hanumanji.ai suggestion form.\n\n### Text name\n${literalIssueText(name)}`
      + `\n\n### Original language\n${literalIssueText(body.language.trim() || 'Not provided')}`
      + `\n\n### Source or edition\n${literalIssueText(body.source.trim() || 'Not provided')}`
      + (attribution ? `\n\n### Suggested by\n${literalIssueText(attribution)}` : '')
  };
  let response;
  try {
    response = await fetch(REPOSITORY + '/issues', {
      method: 'POST', headers: {
        Accept: 'application/vnd.github+json', Authorization: `Bearer ${env.SACRED_TEXT_SUGGESTIONS_GITHUB_TOKEN}`,
        'Content-Type': 'application/json', 'User-Agent': 'hanuman-sacred-text-suggestions', 'X-GitHub-Api-Version': '2022-11-28'
      },
      body: JSON.stringify(issue), signal: AbortSignal.timeout(15000)
    });
  } catch {
    return error(503, 'request_uncertain');
  }
  if (response.status !== 201) {
    if (response.status < 500) {
      await callQuota(stub, { action: 'request-fail', id: body.requestId });
      return error(503, 'request_unavailable');
    }
    return error(503, 'request_uncertain');
  }
  await callQuota(stub, { action: 'request-complete', id: body.requestId });
  return Response.json({ receipt: body.requestId }, { status: 201 });
}
