# Spiritual Guidance API Configuration

The spiritual guidance feature uses configurable chat providers through a Cloudflare Worker proxy. Nemotron 3 Ultra through NVIDIA API Catalog (build.nvidia.com) is the default; OpenAI GPT-5.4 mini is a manual recovery option. Internal Inference Hub is not configured. OpenAI query embeddings remain unchanged. See [chat provider configuration](../guides/chat-provider-switching.md) for setup, model selection and validation. The RAG system searches across enabled collections independently of the chat provider.

## Current Setup: Cloudflare Worker

**Architecture:**
```
User Browser → Cloudflare Worker → OpenAI or NVIDIA API Catalog → Response
                (chat routing)

Verse retrieval → Existing configured embedding provider (unchanged)
```

**Benefits:**
- ✅ Users don't need their own OpenAI API key
- ✅ Frictionless experience (no signup required)
- ✅ API key securely stored as Cloudflare secret
- ✅ Daily allowance: 5 questions per browser/IP, with a reset countdown and admin exceptions
- ✅ Burst limiting: 10 model calls/minute per IP
- ✅ Free Cloudflare tier (100k requests/day)
- ✅ Works with GitHub Pages hosting

**Configuration:**
```yaml
# _config.yml
guidance_worker_url: "https://hanumanji-api.arungupta.workers.dev"
```

## How It Works

1. User asks a question in the guidance interface
2. Browser sends request to Cloudflare Worker
3. Worker validates and rate-limits the request
4. Worker validates the configured provider/model and applies that model's request settings
5. The selected provider returns a response
6. Worker normalizes the response for the browser and its verse citations

## Cost

- **Cloudflare Worker**: Free (within 100k requests/day limit)
- **Model APIs**: cost depends on the chosen chat model, retrieval provider and token usage. Compare actual rates and measured token counts during evaluation; an absent catalog price does not imply free usage.

## Security

- API key stored as Cloudflare Worker secret (never exposed to users)
- Daily quotas and exceptions are enforced in durable server storage; see [Guidance quotas](../guides/guidance-quotas.md) for deployment, counting policy and admin commands.
- Burst limiting allows 10 model calls/minute per IP address.
- CORS configured to accept requests from any origin (can be restricted to your domain)
- Quota storage contains opaque identifiers, counts and exception metadata; no questions, answers or raw IPs are stored in the quota object.

## Alternative: User-Provided API Key

The code supports an alternative mode where users provide their own OpenAI API keys:

```yaml
# To enable user-provided key mode:
guidance_worker_url: ""
```

This removes all costs for you but adds friction (users must create OpenAI accounts and enter API keys).

**Not currently used** - keeping Cloudflare Worker for better UX.

## Deployment

See [deployment guide](../guides/cloudflare-worker-setup.md) for deployment instructions.
