# Chat providers and models

The guidance page can use direct OpenAI or NVIDIA Inference Hub through the Cloudflare Worker. Embedding configuration and indexes are independent and are not changed by a chat selection.

## Configuration

- `_data/chat.yml` selects the site default with `active_provider` and `active_model`.
- `_data/chat-providers.json` is the shared provider/model registry, consumed by Jekyll and imported by the Worker. Each provider specifies its base URL, secret binding name, default model and model profiles. Profiles specify the API format, token parameter, output budget and supported options.
- The registry contains no secret values. Only registered provider/model pairs are accepted by the Worker; client-supplied URLs, token budgets and sampling options are ignored.

OpenAI / GPT-4o remains the existing baseline for this integration change. Replacing that default before its January 14, 2027 shutdown is tracked in [#40](https://github.com/sanatan-learnings/hanuman-gpt/issues/40).

The Hub registry includes:

| Model | API | Purpose |
|---|---|---|
| `nvidia/nvidia/nemotron-3-ultra` | Chat Completions | Initial Hindi/English integration trial |
| `openai/openai/gpt-6.2-sol` | Responses | Alternative model and Responses adapter trial |

These are catalog-based profiles, not an assertion that a deployment's key has access. Confirm the exact model IDs and supported request options using the application's Hub key. Nemotron's profile disables thinking through `chat_template_kwargs.enable_thinking`; verify that the Hub deployment accepts this option and returns final text. Empty, reasoning-only and output-limited results are surfaced as errors.

## Test NVIDIA Inference Hub

1. Confirm NVIDIA Inference Hub permits this public application's workload and that its API is reachable from Cloudflare. Use a dedicated application credential with the required model entitlements.
2. Store the key as a Worker secret:

   ```bash
   wrangler secret put INFERENCE_HUB_API_KEY
   ```

   Keep `OPENAI_API_KEY` for the existing OpenAI chat and embedding paths. Never paste either key into the browser, repository or test output.

3. Run the checks, then deploy the **Worker first** using the same repository revision as the site:

   ```bash
   node --test tests/*.test.mjs
   wrangler deploy --dry-run
   wrangler deploy
   ```

   Wrangler bundles the imported registry and shared protocol module. Pasting only `cloudflare-worker.js` into the dashboard is no longer sufficient.

4. Publish the site. On `/guidance/?lang=en`, open **Config**, choose **NVIDIA Inference Hub**, then choose **Nemotron 3 Ultra** under **Chat model**. The model menu updates for the selected provider, and choices are remembered per browser and provider. Conversation history is preserved when switching between answers. Provider/model switching is blocked while an answer is in flight.
5. Verify English and Hindi questions, a follow-up, rendered citations and the displayed provider/model. Then test GPT-6.2 Sol to exercise Responses normalization. Test a deployment without the Hub secret and confirm a clear configuration error.

## Local dev server

Use Ruby 3.3 (matching the site workflow), Bundler 4.0.4 and Node 22 or newer. Install the site dependencies once:

```bash
gem install bundler -v 4.0.4
bundle install
```

Copy the checked-in sample from the repository root:

```bash
cp .dev.vars.example .dev.vars
```

Open `.dev.vars` in your editor and fill in `OPENAI_API_KEY` and, for Hub chat, `INFERENCE_HUB_API_KEY`. The sample contains empty values; copying it alone does not configure authentication. If `.dev.vars` already exists, edit it rather than overwriting it. Restart the local Worker after changing keys.

The OpenAI key is still needed for query embeddings when testing Hub chat. `.dev.vars` is ignored by Git and excluded from the site build; `.dev.vars.example` is tracked as a template. The separate `.env` file is for content-generation scripts and is not read by this Worker setup. Do not commit credentials. Local mode does not deploy a Worker, but requests to model providers use the supplied credentials and their quotas.

Start two terminals from the checkout:

```bash
# Terminal 1: local Worker, reads .dev.vars automatically
npx wrangler@4 dev --local --ip 127.0.0.1 --port 8787
```

```bash
# Terminal 2: local Jekyll site, explicitly selects the local Worker
bundle exec jekyll serve --config _config.yml,_config.dev.yml \
  --host 127.0.0.1 --port 4000 --force_polling
```

Open <http://127.0.0.1:4000/guidance/?lang=en>, expand Config and select NVIDIA Inference Hub / Nemotron 3 Ultra. Ask an English question, a Hindi question and a follow-up. Browser Network requests must go to `127.0.0.1:8787`; the local Worker terminal reports the selected provider/model. The same page with `?lang=hi` tests the Hindi interface. Existing browser preferences may override `_data/chat.yml`.

The local override applies to chat and query embeddings. Without `--config _config.yml,_config.dev.yml`, the site uses the production Worker URL. Use the repository's OpenAI collection embedding files for retrieval; this workflow does not require regenerating them.

Example Worker request (replace the deployment URL):

```bash
curl https://YOUR-WORKER.workers.dev \
  -H 'Content-Type: application/json' \
  -d '{"type":"chat_inference-hub","model":"nvidia/nvidia/nemotron-3-ultra","messages":[{"role":"user","content":"हनुमानजी से साहस के बारे में क्या सीख सकते हैं?"}]}'
```

Both API formats return the browser's existing `choices[0].message.content` shape, plus provider/model metadata. System instructions and prior user/assistant messages are forwarded. This is text-only, non-streaming chat; tool calls, images and audio are outside this change.

## Limits and failures

- Chat requests allow 1–40 text messages and at most 120,000 characters in total.
- Output budgets and request options come from the Worker registry, not the caller. Models outside the registry are rejected.
- The upstream deadline is 45 seconds, configurable with Worker variable `CHAT_TIMEOUT_MS` up to 60 seconds.
- Missing secrets return 503; upstream authorization failures return 502; provider quota errors return 429; timeouts return 504. Raw upstream error bodies are not exposed to the browser.
- The existing in-memory per-IP rate limiter remains best-effort across Worker instances.
- Without a Worker, user-provided-key mode supports OpenAI only. Hub credentials are never collected client-side.

## Default and rollback

Selecting a model under Config changes only that browser. To change the site default, edit `_data/chat.yml`, rebuild and publish. `_config.yml` selects the production Worker URL; `_config.dev.yml` overrides it for local testing. Saved browser choices take precedence; remove `hc_chat_provider_override` and `hc_chat_model_overrides` from local storage to test the site default again.

To revert an integration trial, choose OpenAI under Config or restore the previous provider/model default. Keep the registry version consistent between Worker and site. After GPT-4o's shutdown, recovery must use a supported model, not GPT-4o.

## Verification status

All 16 automated tests pass with mocked upstream APIs. They cover routing, credentials, request parameters, English/Hindi text transport, conversation history, storage recovery, provider-neutral throttling messages, response normalization and the existing embedding path.

Local smoke tests also returned HTTP 200 for OpenAI query embeddings and chat, and for English/Hindi follow-up requests through NVIDIA Inference Hub using Nemotron 3 Ultra and GPT-6.2 Sol. The local Jekyll guidance page and its required scripts, styles and OpenAI embedding manifest loaded successfully. These checks establish connectivity and response handling, not comparative answer quality.

Before production rollout, confirm permission for this public application's workload and connectivity from the deployed Cloudflare Worker. No production deployment was performed as part of these local checks. Comparative answer-quality and cost evaluation belongs to #40; embedding provider/model separation belongs to #42.
