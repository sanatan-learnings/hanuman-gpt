// Optional UI regression check using real browser code and mocked API/index responses.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require(process.env.GUIDANCE_TEST_PLAYWRIGHT || 'playwright');
const root = path.resolve(__dirname, '..');
const json = name => JSON.parse(fs.readFileSync(path.join(root, '_data', name + '.json')));
(async () => {
  const browser = await chromium.launch({ headless: true, ...(process.env.GUIDANCE_TEST_CHROMIUM ? { executablePath: process.env.GUIDANCE_TEST_CHROMIUM } : {}) });
  const context = await browser.newContext();
  // Verification is a fixture here; backend tests validate actual verification responses.
  await context.addInitScript(() => { window.turnstile = {
    render(_, options) { window.fixtureVerify = options.callback; options.callback('fixture-token'); return 'fixture-widget'; },
    reset() { window.fixtureVerify?.('fixture-token'); }
  }; });
  let used = 4, limit = 5;
  let requestStatus = 201;
  const requests = [];
  const sourceId = 'hanuman-chalisa/chaupai-22';
  const verse = { collection: 'hanuman-chalisa', url: '/chalisa/chaupai-22/', embedding: Array(1536).fill(0.1) };
  const answer = { source_ids: [sourceId], reflection: 'Find courage through service.', practices: [], uncertainty: '' };
  const ids = new Set(), questionIds = [], errors = [];
  let html = fs.readFileSync(path.join(root, 'guidance.html'), 'utf8')
    .replace(/^---[\s\S]*?---/, '').replace(/<script>[\s\S]*?<\/script>/g, '')
    .replace(/{%[\s\S]*?%}/g, '').replace(/{{[\s\S]*?}}/g, '')
    .replace('<script type="module" src=""></script>', `<script>
      window.GUIDANCE_COLLECTIONS = { 'hanuman-chalisa': { enabled: true, permalink_base: '/chalisa/', name_en: 'Hanuman Chalisa', name_hi: 'हनुमान चालीसा' } };
      window.EMBEDDINGS_CONFIG = ${JSON.stringify({ provider: 'openai', model: 'text-embedding-3-small', providers: json('embedding-providers'), indexes: json('embedding-indexes') })};
      window.CHAT_CONFIG = ${JSON.stringify({ provider: 'openai', model: 'gpt-5.4-mini', providers: json('chat-providers'), workerUrl: 'https://guidance.test/worker' })};
    </script><script type="module" src="/assets/js/guidance.js"></script>`);
  if (process.env.GUIDANCE_TEST_SITE) html = fs.readFileSync(path.join(process.env.GUIDANCE_TEST_SITE, 'guidance/index.html'), 'utf8')
    .replace(/workerUrl:\s*"[^"]*"/, 'workerUrl: "https://guidance.test/worker"');
  await context.route('**/*', async route => {
    const request = route.request(), url = new URL(request.url());
    if (url.hostname !== 'guidance.test') return route.abort();
    if (url.pathname === '/') return route.fulfill({ contentType: 'text/html; charset=utf-8', body: html });
    if (url.pathname.startsWith('/assets/js/')) return route.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(path.join(root, url.pathname)) });
    if (process.env.GUIDANCE_TEST_SITE && url.pathname.startsWith('/assets/css/')) return route.fulfill({ contentType: 'text/css', body: fs.readFileSync(path.join(process.env.GUIDANCE_TEST_SITE, url.pathname)) });
    if (url.pathname === '/quota/requests') {
      const body = request.postDataJSON(); requests.push(body);
      return route.fulfill({ status: requestStatus, json: requestStatus === 201 ? { receipt: body.requestId } : { error: { type: 'request_rate_limited' } } });
    }
    if (url.pathname === '/worker') {
      const body = request.postDataJSON();
      const quota = () => ({ used, limit, remaining: limit === null ? null : Math.max(0, limit - used), serverNow: Date.now(), resetAt: Date.now() + 3600000 });
      if (body.type === 'guidance_quota') return route.fulfill({ json: { quota: quota(), requestForm: { enabled: true, siteKey: 'fixture-site-key' } } });
      questionIds.push(body.questionId);
      if (!ids.has(body.questionId)) { ids.add(body.questionId); used++; }
      const reply = body.type === 'embeddings' ? { data: [{ embedding: Array(1536).fill(0.1) }] }
        : { choices: [{ message: { content: JSON.stringify(body.chatStage === 'rerank' ? { source_ids: [sourceId] } : answer) }, finish_reason: 'stop' }] };
      return route.fulfill({ json: reply, headers: { 'X-Guidance-Quota': JSON.stringify(quota()) } });
    }
    if (url.pathname.endsWith('index.json')) return route.fulfill({ json: { files: [{ path: '/fixture-vectors.json' }] } });
    if (url.pathname === '/fixture-vectors.json') return route.fulfill({ json: { provider: 'openai', model: 'text-embedding-3-small', dimensions: 1536, verses: { en: [verse], hi: [verse] } } });
    if (url.pathname === '/content/v1/en/verses/' + sourceId + '.json' || url.pathname === '/content/v1/hi/verses/' + sourceId + '.json') {
      return route.fulfill({ json: { schema_version: '1.0', type: 'verse', id: sourceId,
        collection: 'hanuman-chalisa', language: url.pathname.split('/')[3],
        canonical_url: 'https://hanumanji.ai/chalisa/chaupai-22/',
        source: { text: 'सब सुख लहै तुम्हारी सरना। तुम रक्षक काहू को डर ना॥', printed_reference: '22' },
        content: { literal_translation: 'When you are the protector, there is no fear.' } } });
    }
    return route.fulfill({ status: 404, body: 'Unknown fixture' });
  });
  try {
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(error.message));
    await page.goto('https://guidance.test/');
    await page.waitForFunction(() => document.getElementById('guidanceQuotaStatus').textContent.includes('1 of 5'));
    await page.locator('#queryInput').fill('How can I find courage?');
    await page.locator('#sendButton').click();
    await page.waitForFunction(() => document.getElementById('guidanceQuotaStatus').textContent === 'Daily limit reached.');
    await page.waitForFunction(() => document.getElementById('messageList').textContent.includes('Find courage through service'));
    assert.equal(await page.locator('#sendButton').isDisabled(), true);
    assert.equal(new Set(questionIds).size, 1);
    assert.equal(questionIds.length, 3);
    assert.match(await page.locator('#guidanceQuotaTimer').innerText(), /Try again in/);
    assert.equal(await page.locator('#guidanceQuotaSupportId').count(), 0);
    assert.doesNotMatch(await page.locator('body').innerText(), /Support ID for limit exceptions/);
    const fillRequest = async target => {
      await target.locator('#guidanceLimitRequest > summary').click();
      await target.locator('#guidanceRequestLimit').selectOption('20');
      await target.locator('#guidanceRequestDuration').selectOption('7');
      await target.locator('#guidanceRequestReason').fill('I am studying the sacred texts each evening.');
      assert.equal(await target.locator('#guidanceRequestEmail, input[type="email"]').count(), 0);
      const countBeforeConsent = requests.length;
      await target.locator('#guidanceLimitRequestForm button[type="submit"]').click();
      assert.equal(requests.length, countBeforeConsent);
      await target.locator('[name="consent"]').check();
      await target.locator('#guidanceLimitRequestForm button[type="submit"]').click();
    };
    await fillRequest(page);
    await page.waitForFunction(() => document.getElementById('guidanceLimitRequestStatus').textContent === 'Request sent. Check your allowance later.');
    assert.equal(await page.locator('#guidanceLimitRequest > p').isVisible(), false);
    assert.equal(requests.length, 1);
    assert.equal(requests[0].limit, 20);
    assert.equal(requests[0].durationDays, 7);
    assert.equal(requests[0].email, undefined);
    assert.equal(requests[0].supportId, undefined);
    assert.equal(requests[0].key, undefined);
    assert.equal(await page.locator('#guidanceRequestReason').inputValue(), '');
    assert.doesNotMatch(await page.evaluate(() => JSON.stringify(localStorage)), /reader@example|sacred texts/);
    const tab = await context.newPage();
    await tab.goto('https://guidance.test/');
    await tab.waitForFunction(() => document.getElementById('guidanceQuotaStatus').textContent === 'Daily limit reached.');
    requestStatus = 429;
    await fillRequest(tab);
    await tab.waitForFunction(() => document.getElementById('guidanceLimitRequestStatus').textContent.includes('already submitted'));
    assert.equal(await tab.locator('#guidanceRequestReason').inputValue(), 'I am studying the sacred texts each evening.');
    limit = 20;
    await page.locator('#guidanceQuotaRefresh').click();
    await page.waitForFunction(() => document.getElementById('guidanceQuotaStatus').textContent.includes('15 of 20'));
    assert.equal(await page.locator('#sendButton').isDisabled(), false);
    limit = null;
    await tab.locator('#guidanceQuotaRefresh').click();
    await tab.waitForFunction(() => document.getElementById('guidanceQuotaStatus').textContent.includes('Unlimited'));
    limit = 5;
    await tab.locator('#guidanceQuotaRefresh').click();
    await tab.waitForFunction(() => document.getElementById('guidanceQuotaStatus').textContent === 'Daily limit reached.');
    assert.equal(await tab.locator('#sendButton').isDisabled(), true);
    await tab.evaluate(() => localStorage.setItem('preferredLanguage', 'hi'));
    await page.waitForFunction(() => document.getElementById('guidanceQuotaStatus').textContent.includes('सीमा'));
    assert.deepEqual(errors, []);
    await page.screenshot({ path: path.join(require('node:os').tmpdir(), 'hanuman-quota-browser.png'), fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('https://guidance.test/?lang=hi');
    await page.waitForFunction(() => document.getElementById('guidanceQuotaStatus').textContent.includes('सीमा'));
    assert.equal(await page.locator('#sendButton').isDisabled(), true);
    assert.match(await page.locator('#guidanceQuotaTimer').innerText(), /\d\d:\d\d:\d\d/);
    assert.equal(await page.locator('#guidanceQuotaRefresh').isVisible(), true);
    await page.screenshot({ path: path.join(require('node:os').tmpdir(), 'hanuman-quota-browser-mobile.png'), fullPage: true });
    console.log('Browser UI: quota/countdown, tabs, exceptions, hidden Support ID, request success/throttling/privacy, and mobile Hindi passed.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
