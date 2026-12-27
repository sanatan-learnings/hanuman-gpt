# Chat providers and models

See [model decisions](../reference/model-decisions.md) for current choices,
recommendations and availability limits. This guide covers configuration and
operation. Chat selection does not change query embeddings or collection indexes.

## Runtime configuration

This personal project uses public provider accounts. Internal NVIDIA Inference Hub is no longer configured, and its production Worker secret has been removed. Hub keys and public NVIDIA keys are not interchangeable. Old `chat_inference-hub` requests are rejected; saved browser Hub preferences recover to the configured site default.

| Provider | Endpoint | Worker secret | Configured model |
|---|---|---|---|
| OpenAI | `https://api.openai.com/v1` | `OPENAI_API_KEY` | `gpt-5.4-mini` |
| NVIDIA API Catalog | `https://integrate.api.nvidia.com/v1` | `NVIDIA_API_KEY` | `nvidia/nemotron-3.5-lightning-30b-a3b` |

The registry also contains Nemotron 3 Ultra (`nvidia/nemotron-3-ultra-550b-a55b`). See the [comparison procedure](lightning-evaluation.md) for evaluation commands and the decision record for its availability status.

`_data/chat.yml` selects the default. `_data/chat-providers.json` is the shared browser/Worker registry. Client-supplied endpoints, token budgets and sampling options are ignored. Direct browser key mode supports OpenAI only.

## Public NVIDIA credentials

Sign in at the [Nemotron model page](https://build.nvidia.com/nvidia/nemotron-3-ultra-550b-a55b/build), select **Generate API Key**, and save the public key as `NVIDIA_API_KEY`. Never reuse `INFERENCE_HUB_API_KEY` or place keys in browser code.

The public service has separate limits and terms. Free trial access is for evaluation; production use requires an appropriate NVIDIA or provider subscription. A selectable provider does not establish production entitlement. See [API reference](https://build.nvidia.com/nvidia/nemotron-3-ultra-550b-a55b/apireference) and [trial terms](https://assets.ngc.nvidia.com/products/api-catalog/legal/NVIDIA%20API%20Trial%20Terms%20of%20Service.pdf).

## Local dev server

Use Ruby 3.3, Bundler 4.0.4 and Node 22 or newer. From the repository root:

```bash
gem install bundler -v 4.0.4
bundle install
cp .dev.vars.example .dev.vars
```

If `.dev.vars` exists, edit it instead of overwriting it. Fill in `OPENAI_API_KEY` and `NVIDIA_API_KEY`; copying empty values alone does not configure access. OpenAI is still needed for query embeddings when NVIDIA handles chat. Restart the Worker after key changes. `.dev.vars` is ignored by Git and excluded from the site build; `.env` is for content-generation scripts.

Start two terminals:

```bash
# Terminal 1
npx wrangler@4 dev --local --ip 127.0.0.1 --port 8787
```

```bash
# Terminal 2: explicitly use the local Worker
bundle exec jekyll serve --config _config.yml,_config.dev.yml \
  --host 127.0.0.1 --port 4000 --force_polling
```

Open <http://127.0.0.1:4000/guidance/?lang=en>, expand Config, choose **NVIDIA API Catalog**, then **Nemotron 3.5 Lightning**. Test English, Hindi and follow-ups; use `?lang=hi` for the Hindi interface. Confirm browser requests go to `127.0.0.1:8787`. Local requests still consume provider quota.

## Deployment and verification

Set the public key on the Worker, then deploy the Worker before the matching site revision:

```bash
npx wrangler@4 secret put NVIDIA_API_KEY
node --test tests/*.test.mjs
npx wrangler@4 deploy --dry-run
npx wrangler@4 deploy
```

Preserve both provider secrets. Missing NVIDIA credentials return a configuration error without silently switching providers. Removed Hub routes and removed GPT-4o requests return HTTP 400. Deploy the Worker registry before the site so saved OpenAI selections resolve to the new model on both sides.

Verify the public endpoint locally and from Cloudflare before declaring rollout complete. Earlier internal Hub tests do not validate this endpoint. Automated tests mock upstream calls and cover endpoint/key isolation, model parameters, old Hub preference recovery, rejected Hub routes, English/Hindi errors, follow-ups and response handling.

To reset a browser with a saved NVIDIA preference, choose OpenAI / GPT-5.4 mini
under Config or clear `hc_chat_provider_override` and `hc_chat_model_overrides`
to use the site default. Existing valid saved selections remain in effect;
a saved OpenAI GPT-4o selection resolves to GPT-5.4 mini. There is no automatic
cross-provider fallback. Model choices and rationale remain in the decision record.

GPT-5.4 mini uses `max_completion_tokens` and `reasoning_effort: none` without sampling overrides. See its [model documentation](https://developers.openai.com/api/docs/models/gpt-5.4-mini). Its request handling has automated coverage; perform a live production recovery check after deploying this registry. #40 tracks default replacement and production verification; Lightning evaluation is separate. #41 and #42 own embedding coverage and provider/model separation.

Chat limits remain 1–40 text messages and 120,000 characters, with a 45-second timeout (up to 60 seconds via `CHAT_TIMEOUT_MS`). IP rate limiting is best-effort. Provider errors and throttling messages are sanitized.
