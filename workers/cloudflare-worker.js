/**
 * Cloudflare Worker - API Proxy for Hanuman GPT
 *
 * This worker securely proxies chat and embedding requests without exposing API keys.
 * Deploy this to Cloudflare Workers and set required secrets.
 *
 * Deployment:
 *   1. Go to https://dash.cloudflare.com/
 *   2. Workers & Pages > Create Application > Create Worker
 *   3. Run wrangler deploy from this repository (bundles shared imports)
 *   4. Settings > Variables > Add secrets:
 *      - OPENAI_API_KEY (for chat + OpenAI embeddings)
 *      - NVIDIA_API_KEY (for NVIDIA API Catalog chat trials)
 *      - HF_TOKEN (for Hugging Face embeddings)
 *      - AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY (+ AWS_SESSION_TOKEN if temporary creds)
 *      - AWS_REGION (for Bedrock embeddings, e.g. us-east-1)
 *   5. Copy worker URL (e.g., https://hanumanji-api.your-subdomain.workers.dev)
 *   6. Update guidance_worker_url in _config.yml
 */

import embeddingProviders from '../_data/embedding-providers.json' with { type: 'json' };
import embeddingIndexes from '../_data/embedding-indexes.json' with { type: 'json' };
import { resolveEmbeddingModel, buildEmbeddingRequest, normalizeEmbeddingResponse } from '../assets/js/embedding-protocol.mjs';

import { handleTelemetry, writeOperationalEvent } from './operational-telemetry.mjs';
import { elapsed } from '../assets/js/operational-events.mjs';

import chatProviders from '../_data/chat-providers.json' with { type: 'json' };
import { resolveChatModel, buildChatRequest, normalizeChatResponse } from '../assets/js/chat-protocol.mjs';
import { UUID, quotaKey, quotaStub, callQuota } from './guidance-quota.js';
import { handleLimitRequest, requestConfiguration } from './guidance-requests.js';
import { readIntakeJson } from './request-intake.js';
import { handleSacredTextSuggestion } from './sacred-text-suggestions.js';

function chatError(message, status, type) {
  return Response.json({ error: { message, type } }, { status, headers: CORS_HEADERS });
}

async function handleChatRequest(body, env, metrics, admit) {
  let selection;
  try {
    const provider = body.type === 'chat_nvidia-api' ? 'nvidia-api' : 'openai';
    selection = resolveChatModel(chatProviders, provider, body.model);
  } catch (error) {
    return chatError(error.message, 400, 'invalid_request_error');
  }
  const messages = body.messages;
  if (!Array.isArray(messages) || messages.length === 0 || messages.length > 40 ||
      messages.some(message => !message || !['system', 'user', 'assistant'].includes(message.role) ||
        typeof message.content !== 'string' || !message.content.trim()) ||
      messages.reduce((total, message) => total + message.content.length, 0) > 120000) {
    return chatError('Provide 1–40 text messages, up to 120,000 characters in total.', 400, 'invalid_request_error');
  }
  Object.assign(metrics, { provider: selection.provider, model: selection.model });
  const key = env[selection.providerConfig.secret];
  if (!key) return chatError('The selected chat provider is not configured.', 503, 'configuration_error');
  if (body.chatStage !== undefined && !['rerank', 'answer'].includes(body.chatStage)) {
    return chatError('Invalid chat stage.', 400, 'invalid_request_error');
  }
  const rejection = await admit?.(body.chatStage === 'rerank' ? 'rerank' : 'chat');
  if (rejection) return rejection;

  const upstream = buildChatRequest(selection, messages);
  const controller = new AbortController();
  const configuredTimeout = Number(env.CHAT_TIMEOUT_MS);
  const timeoutMs = configuredTimeout > 0 ? Math.min(configuredTimeout, 60000) : 45000;
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(upstream.url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(upstream.body),
      signal: controller.signal
    });
    metrics.upstream_status = response.status;
    if (!response.ok) {
      metrics.outcome = response.status === 429 ? 'rate_limited' : 'provider_error';
      if (response.status === 429) metrics.rate_limit_source = 'provider';
      if (response.status === 429) return chatError('The chat provider is busy or its quota is exhausted. Please try again later.', 429, 'rate_limit_error');
      if ([401, 403].includes(response.status)) return chatError('The chat provider could not authorize this model. Please contact the site operator.', 502, 'provider_auth_error');
      return chatError('The chat provider is unavailable. Please try again later.', 502, 'provider_error');
    }
    const normalized = normalizeChatResponse(await response.json(), selection.profile.api);
    return Response.json({ ...normalized, model: selection.model, provider: selection.provider }, { headers: CORS_HEADERS });
  } catch (error) {
    if (controller.signal.aborted) {
      metrics.outcome = 'timeout';
      return chatError('The chat provider took too long to respond. Please try again.', 504, 'timeout_error');
    }
    metrics.outcome = 'provider_error';
    // Never relay an upstream exception: it may contain credentials or internal URLs.
    return chatError('The chat provider returned no complete answer. Please retry or choose another model.', 502, 'provider_error');
  } finally {
    clearTimeout(timer);
  }
}

// CORS headers for browser requests
const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*', // Change to your domain for better security: 'https://sanatan-learnings.github.io'
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, X-Guidance-Browser, Authorization',
  'Access-Control-Expose-Headers': 'X-Guidance-Quota, Retry-After',
  'Cache-Control': 'no-store',
};

// Rate limiting configuration (optional but recommended)
const RATE_LIMIT = {
  requests: 10,    // Max requests
  per: 60 * 1000,  // Per 60 seconds
};

// Simple in-memory rate limiter (resets on worker restart)
const rateLimitMap = new Map();
const encoder = new TextEncoder();

function checkRateLimit(ip) {
  const now = Date.now();
  const record = rateLimitMap.get(ip) || { count: 0, resetAt: now + RATE_LIMIT.per };

  // Reset if time window expired
  if (now > record.resetAt) {
    record.count = 0;
    record.resetAt = now + RATE_LIMIT.per;
  }

  record.count++;
  rateLimitMap.set(ip, record);

  return record.count <= RATE_LIMIT.requests;
}

function toHex(buffer) {
  const bytes = new Uint8Array(buffer);
  let hex = '';
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

async function sha256Hex(value) {
  const data = typeof value === 'string' ? encoder.encode(value) : value;
  const digest = await crypto.subtle.digest('SHA-256', data);
  return toHex(digest);
}

async function hmacSha256(keyBytes, data) {
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    keyBytes,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const signature = await crypto.subtle.sign('HMAC', cryptoKey, encoder.encode(data));
  return new Uint8Array(signature);
}

async function getSignatureKey(secretAccessKey, dateStamp, region, service) {
  const kDate = await hmacSha256(encoder.encode(`AWS4${secretAccessKey}`), dateStamp);
  const kRegion = await hmacSha256(kDate, region);
  const kService = await hmacSha256(kRegion, service);
  return hmacSha256(kService, 'aws4_request');
}

function getAmzDate() {
  const now = new Date();
  const iso = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  return {
    amzDate: iso,
    dateStamp: iso.slice(0, 8)
  };
}

async function handleEmbeddingRequest(body, env, metrics, admit) {
  let selection, request;
  try {
    const provider = Object.keys(embeddingProviders).find(id => embeddingProviders[id].worker_type === body.type);
    selection = resolveEmbeddingModel(embeddingProviders, embeddingIndexes, provider, body.model);
    request = buildEmbeddingRequest(selection, body.input);
    Object.assign(metrics, { provider: selection.provider, model: selection.model });
  } catch (error) {
    return chatError(error.message, 400, 'invalid_request_error');
  }
  const config = selection.providerConfig;
  const bedrock = config.api === 'bedrock_cohere';
  if (bedrock ? (!env.AWS_ACCESS_KEY_ID || !env.AWS_SECRET_ACCESS_KEY) : !env[config.secret]) {
    metrics.outcome = 'configuration_error';
    return chatError('Embedding provider credentials are not configured', 500, 'configuration_error');
  }
  const rejection = await admit?.('embedding');
  if (rejection) return rejection;
  const controller = new AbortController();
  const configuredTimeout = Number(env.EMBEDDING_TIMEOUT_MS);
  const timeoutMs = configuredTimeout > 0 ? Math.min(configuredTimeout, 60000) : 45000;
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = bedrock
      ? await invokeBedrockEmbeddings(env, selection.model, request.body, controller.signal)
      : await fetch(request.url, {
          method: 'POST', headers: { Authorization: 'Bearer ' + env[config.secret], 'Content-Type': 'application/json' },
          body: JSON.stringify(request.body), signal: controller.signal
        });
    metrics.upstream_status = response.status;
    if (!response.ok) {
      metrics.outcome = response.status === 429 ? 'rate_limited' : 'provider_error';
      if (response.status === 429) metrics.rate_limit_source = 'provider';
      const status = response.status === 429 ? 429 : 502;
      return chatError('Embedding provider request failed', status, status === 429 ? 'rate_limit_error' : 'upstream_error');
    }
    const payload = await response.json();
    const embedding = normalizeEmbeddingResponse(selection, payload);
    // Retain existing public response shapes for deployed clients.
    return Response.json(bedrock ? { provider: selection.provider, model: selection.model, embedding } : payload,
      { headers: CORS_HEADERS });
  } catch {
    if (controller.signal.aborted) {
      metrics.outcome = 'timeout';
      return chatError('The embedding provider took too long to respond. Please try again.', 504, 'timeout_error');
    }
    metrics.outcome = 'provider_error';
    return chatError('Embedding provider returned an invalid response or is unavailable', 502, 'upstream_error');
  } finally {
    clearTimeout(timer);
  }
}

async function invokeBedrockEmbeddings(env, modelId, queryBody, signal) {
  const accessKeyId = env.AWS_ACCESS_KEY_ID;
  const secretAccessKey = env.AWS_SECRET_ACCESS_KEY;
  const sessionToken = env.AWS_SESSION_TOKEN;
  const region = env.AWS_REGION || 'us-east-1';
  const service = 'bedrock';
  const host = `bedrock-runtime.${region}.amazonaws.com`;
  const canonicalUri = `/model/${encodeURIComponent(modelId)}/invoke`;
  const endpoint = `https://${host}${canonicalUri}`;
  const requestBody = JSON.stringify(queryBody);
  const payloadHash = await sha256Hex(requestBody);
  const { amzDate, dateStamp } = getAmzDate();

  const canonicalHeadersObj = {
    'content-type': 'application/json',
    'host': host,
    'x-amz-content-sha256': payloadHash,
    'x-amz-date': amzDate
  };
  if (sessionToken) {
    canonicalHeadersObj['x-amz-security-token'] = sessionToken;
  }

  const signedHeaderKeys = Object.keys(canonicalHeadersObj).sort();
  const signedHeaders = signedHeaderKeys.join(';');
  const canonicalHeaders = signedHeaderKeys
    .map((k) => `${k}:${canonicalHeadersObj[k]}`)
    .join('\n') + '\n';

  const canonicalRequest = [
    'POST',
    canonicalUri,
    '',
    canonicalHeaders,
    signedHeaders,
    payloadHash
  ].join('\n');

  const algorithm = 'AWS4-HMAC-SHA256';
  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
  const stringToSign = [
    algorithm,
    amzDate,
    credentialScope,
    await sha256Hex(canonicalRequest)
  ].join('\n');

  const signingKey = await getSignatureKey(secretAccessKey, dateStamp, region, service);
  const signature = toHex(await hmacSha256(signingKey, stringToSign));

  const authorization = `${algorithm} Credential=${accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const headers = {
    'Authorization': authorization,
    'Content-Type': 'application/json',
    'X-Amz-Content-Sha256': payloadHash,
    'X-Amz-Date': amzDate
  };
  if (sessionToken) {
    headers['X-Amz-Security-Token'] = sessionToken;
  }

  return fetch(endpoint, {
    method: 'POST',
    headers,
    body: requestBody,
    signal
  });
}

async function handleRequest(request, env, metrics) {
  // Handle CORS preflight
  if (request.method === 'OPTIONS') {
    return new Response(null, {
      headers: CORS_HEADERS,
    });
  }

  // Only allow POST
  if (request.method !== 'POST') {
    return new Response('Method not allowed', {
      status: 405,
      headers: CORS_HEADERS,
    });
  }

  try {
    const pathname = new URL(request.url).pathname;
    const intakeRoute = pathname === '/quota/requests';
    const suggestionRoute = pathname === '/sacred-text-suggestions';
    if (intakeRoute || suggestionRoute) metrics.skip = true;
    const body = intakeRoute || suggestionRoute ? await readIntakeJson(request) : await request.json();
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return chatError('Provide a JSON object.', 400, 'invalid_request_error');
    }
    if (suggestionRoute) {
      const response = await handleSacredTextSuggestion(request, body, env);
      return new Response(response.body, { status: response.status, headers: { ...Object.fromEntries(response.headers), ...CORS_HEADERS } });
    }
    if (pathname === '/quota/admin' || ['guidance_quota', 'guidance_limit_request'].includes(body.type)) metrics.skip = true;
    if (!env.GUIDANCE_QUOTA || !env.GUIDANCE_QUOTA_SECRET) {
      return chatError('Guidance quota storage is not configured.', 503, 'configuration_error');
    }
    // Admin requests never trust a browser-supplied exemption flag or IP address.
    if (pathname === '/quota/admin') {
      if (!env.GUIDANCE_QUOTA_ADMIN_TOKEN || request.headers.get('Authorization') !== `Bearer ${env.GUIDANCE_QUOTA_ADMIN_TOKEN}`) {
        return chatError('Unauthorized.', 401, 'authentication_error');
      }
      if (!/^[a-f0-9]{64}$/.test(body.key) || !['inspect', 'set', 'revoke'].includes(body.action) ||
          (body.action !== 'inspect' && (typeof body.reason !== 'string' || !body.reason.trim() || body.reason.length > 300)) ||
          (body.action === 'set' && ((body.limit !== null && (!Number.isSafeInteger(body.limit) || body.limit < 1 || body.limit > 100000)) ||
            (body.expiresAt != null && (!Number.isSafeInteger(body.expiresAt) || body.expiresAt <= Date.now()))))) {
        return chatError('Invalid exception action, quota key, limit, reason or expiry.', 400, 'invalid_request_error');
      }
      const reply = await callQuota(quotaStub(env, body.key), body);
      return new Response(reply.body, { status: reply.status, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } });
    }
    const browserId = request.headers.get('X-Guidance-Browser');
    const ip = request.headers.get('CF-Connecting-IP');
    if (!UUID.test(browserId) || !ip) {
      return chatError('A persistent browser identifier and trusted client IP are required. Reload Guidance.', 400, 'invalid_request_error');
    }
    const key = await quotaKey(browserId, ip, env.GUIDANCE_QUOTA_SECRET);
    const stub = quotaStub(env, key);
    if (body.type === 'guidance_limit_request') {
      if (!intakeRoute) return chatError('Use the limit-request form.', 400, 'invalid_request_error');
      const response = await handleLimitRequest(request, body, env, key, stub);
      return new Response(response.body, { status: response.status, headers: { ...Object.fromEntries(response.headers), ...CORS_HEADERS } });
    }
    if (intakeRoute) return chatError('Invalid request type.', 400, 'invalid_request_error');
    if (body.type === 'guidance_quota') {
      const reply = await callQuota(stub, { action: 'status' });
      const { quota } = await reply.json();
      return Response.json({ quota, requestForm: requestConfiguration(env) }, { headers: CORS_HEADERS });
    }
    if (!UUID.test(body.questionId)) {
      return chatError('A question ID is required. Reload Guidance.', 400, 'invalid_request_error');
    }
    let quota;
    const admit = async phase => {
      const reply = await callQuota(stub, { action: 'consume', questionId: body.questionId, questionDay: body.questionDay, phase });
      const result = await reply.json();
      quota = result.quota;
      if (reply.status === 429) {
        metrics.outcome = 'rate_limited';
        metrics.rate_limit_source = 'worker';
      }
      if (!reply.ok) return Response.json(result, { status: reply.status, headers: {
        ...CORS_HEADERS, ...(reply.status === 429 ? { 'Retry-After': String(Math.max(1, Math.ceil((quota.resetAt - Date.now()) / 1000))) } : {})
      } });
      return null;
    };
    const withQuota = response => {
      if (quota) response.headers.set('X-Guidance-Quota', JSON.stringify(quota));
      return response;
    };
    // Retain the existing short-term per-IP abuse limit.
    if (!checkRateLimit(ip)) {
      metrics.outcome = 'rate_limited';
      metrics.rate_limit_source = 'worker';
      // After five embedding+chat pairs, the next request may hit both limits.
      // Report the daily lockout so its countdown remains useful to the visitor.
      const state = await callQuota(stub, { action: 'status' });
      quota = (await state.json()).quota;
      if (quota.remaining === 0) return withQuota(Response.json({ quota, error: {
        type: 'daily_quota_exceeded', message: 'Daily Guidance limit reached.'
      } }, { status: 429, headers: { ...CORS_HEADERS,
        'Retry-After': String(Math.max(1, Math.ceil((quota.resetAt - Date.now()) / 1000))) } }));
      return new Response(JSON.stringify({
        error: {
          message: 'Rate limit exceeded. Please try again later.',
          type: 'burst_rate_limit_exceeded',
        }
      }), {
        status: 429,
        headers: {
          ...CORS_HEADERS,
          'Content-Type': 'application/json',
          'Retry-After': '60',
        },
      });
    }

    if (Object.values(embeddingProviders).some(config => config.worker_type === body.type)) {
      metrics.operation = 'query_embedding';
      return withQuota(await handleEmbeddingRequest(body, env, metrics, admit));
    } else if (!body.type || body.type === 'chat_openai' || body.type === 'chat_nvidia-api') {
      metrics.operation = 'chat';
      return withQuota(await handleChatRequest(body, env, metrics, admit));
    } else {
      return new Response(JSON.stringify({
        error: {
          message: `Unsupported request type: ${body.type}`,
          type: 'invalid_request_error',
        }
      }), {
        status: 400,
        headers: {
          ...CORS_HEADERS,
          'Content-Type': 'application/json',
        },
      });
    }


  } catch (error) {
    const invalid = error instanceof SyntaxError || error.status === 413;
    metrics.outcome = invalid ? 'invalid_request' : 'internal_error';
    return new Response(JSON.stringify({
      error: {
        message: error.status === 413 ? 'Request too large.' : invalid ? 'Invalid JSON request.' : 'Guidance is temporarily unavailable.',
        type: invalid ? 'invalid_request_error' : 'internal_error',
      }
    }), {
      status: error.status === 413 ? 413 : invalid ? 400 : 503,
      headers: {
        ...CORS_HEADERS,
        'Content-Type': 'application/json',
      },
    });
  }
}

// Cloudflare Workers entry point
export default {
  async fetch(request, env, ctx) {
    if (new URL(request.url).pathname === '/telemetry') return handleTelemetry(request, embeddingProviders);
    if (request.method === 'OPTIONS') return handleRequest(request, env, {});
    const started = Date.now();
    const metrics = { schema_version: 1, source: 'worker', event: 'api_request',
      operation: 'unknown', provider: 'unknown', model: 'unknown', rate_limit_source: 'none' };
    let response;
    try {
      response = await handleRequest(request, env, metrics);
      return response;
    } finally {
      const status = response?.status || 500;
      const outcome = metrics.outcome || (status < 400 ? 'success' :
        status === 503 ? 'configuration_error' : status < 500 ? 'invalid_request' : 'internal_error');
      if (!metrics.skip) writeOperationalEvent({ ...metrics, outcome, http_status: status, duration_ms: elapsed(started) });
    }
  },
};
