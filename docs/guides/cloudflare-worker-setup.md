# Deployment Guide

This guide covers deploying the Hanuman Chalisa website and its services.

## GitHub Pages (Static Site)

**Live Site:** [https://hanumanji.ai/](https://hanumanji.ai/)

### How It Works

The repository uses Jekyll with GitHub Pages to automatically generate the live site:

1. **Write content** in `_verses/*.md` as YAML front matter
2. **Push to GitHub** - Commit and push changes
3. **Auto-build** - GitHub runs Jekyll automatically
4. **Site is live** - Changes appear within 1-2 minutes

No manual build needed!

### Configuration

Key files:
- `_config.yml` - Jekyll configuration
- `_data/themes.yml` - Theme configuration
- `_layouts/` - Page templates
- `_verses/` - Verse content
- `assets/` - CSS, JavaScript, images

### Testing Locally

```bash
bundle exec jekyll serve
# View at http://localhost:4000/
```

See [setup guide](setup.md) for detailed local development instructions.

## Cloudflare Worker (API Proxy)

Deploy a serverless proxy for configurable chat (OpenAI or NVIDIA API Catalog) and pluggable embeddings providers (OpenAI, Bedrock Cohere, Hugging Face) so users never need to provide keys. See [chat provider/model setup](chat-provider-switching.md) for NVIDIA API Catalog secrets, deployment order and integration checks.

Guidance also requires the Durable Object binding and quota secrets described in [Guidance daily allowance and exceptions](guidance-quotas.md). Deploy using the repository's Wrangler configuration, whose entry point is `workers/entry.js`.

### Sacred text suggestions

The homepage form creates a public issue in `sanatan-learnings/hanuman-gpt`.
Create a separate fine-grained GitHub token scoped to **hanuman-gpt** with
**Issues → Read and write**. [GitHub issue creation permissions](https://docs.github.com/en/rest/issues/issues#create-an-issue).
Set it on the Worker with
`wrangler secret put SACRED_TEXT_SUGGESTIONS_GITHUB_TOKEN`.
The form uses the existing Turnstile site key and secret, with the
`sacred-text-suggestion` action. Deploy the Worker with
`wrangler deploy --keep-vars` and publish the matching site.

Visitors can send one suggestion per network address per day. The Worker
accepts the text name, optional language and source, and an optional public
credit name or nickname.
It keeps the request receipt in a separate quota record. The homepage offers
a GitHub link if the form is unavailable.

### Benefits

- ✅ Keep GitHub Pages static hosting
- ✅ Secure - API key never exposed to users
- ✅ Fast - Cloudflare's global edge network
- ✅ Free tier - 100,000 requests/day
- ✅ Serverless - Auto-scaling, no maintenance

### Quick Deployment (SDK)

```bash
# Create and activate virtual environment
python3 -m venv venv
source venv/bin/activate

# Install SDK
pip install --upgrade sanatan-verse-sdk

# Inspect planned actions (no changes)
verse-deploy --dry-run

# Check currently deployed worker status
verse-deploy --status

# Deploy
verse-deploy
```

`verse-deploy` now supports:
- `--help` - Show usage
- `--status` - Show deployed worker URL/version/bindings
- `--dry-run` - Validate prerequisites and planned actions without deploying

Use `wrangler secret put ...` for multi-provider secrets (`HF_TOKEN`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, optional `AWS_SESSION_TOKEN`). The deploy flow validates/deploys and checks `OPENAI_API_KEY`.

### Manual Deployment

**Prerequisites:**
- Cloudflare account: https://dash.cloudflare.com/sign-up
- OpenAI API key (for OpenAI chat and OpenAI embeddings)
- NVIDIA API Catalog application key (only for NVIDIA public API chat trials)
- AWS IAM credentials with Bedrock model access (required if runtime provider is Bedrock)
- Hugging Face token (required if runtime provider is Hugging Face)
- Node.js and Wrangler CLI

**Steps:**

1. **Create Worker:**
   ```bash
   npm install -g wrangler
   wrangler login
   wrangler deploy
   ```

2. **Add Worker Secrets:**
   ```bash
   wrangler secret put OPENAI_API_KEY
   wrangler secret put GUIDANCE_QUOTA_SECRET
   wrangler secret put GUIDANCE_QUOTA_ADMIN_TOKEN
   # Optional: public build.nvidia.com provider; never use an internal Hub key
   wrangler secret put NVIDIA_API_KEY
   wrangler secret put HF_TOKEN
   wrangler secret put AWS_ACCESS_KEY_ID
   wrangler secret put AWS_SECRET_ACCESS_KEY
   # Optional if using temporary credentials:
   wrangler secret put AWS_SESSION_TOKEN
   ```

3. **Set runtime vars (non-secret):**
   `wrangler.toml` already includes defaults:
   - `AWS_REGION = "us-east-1"`
   - `BEDROCK_EMBEDDING_MODEL = "cohere.embed-multilingual-v3"`

4. **Get Worker URL:**
   - Find at https://dash.cloudflare.com/ → Workers & Pages
   - Format: `https://hanumanji-api.your-subdomain.workers.dev`

5. **Update Frontend:**
   Edit `_config.yml`:
   ```yaml
   guidance_worker_url: "https://your-worker-url.workers.dev"
   ```

6. **Test Chat Path:**
   ```bash
   curl -X POST "https://your-worker-url.workers.dev" \
     -H "Content-Type: application/json" \
     -H "X-Guidance-Browser: $(uuidgen | tr '[:upper:]' '[:lower:]')" \
     -d "{\"questionId\":\"$(uuidgen | tr '[:upper:]' '[:lower:]')\",\"model\":\"gpt-5.4-mini\",\"messages\":[{\"role\":\"user\",\"content\":\"Hello\"}]}"
   ```

7. **Test Embeddings Path (Bedrock):**
   ```bash
   curl -X POST "https://your-worker-url.workers.dev" \
     -H "Content-Type: application/json" \
     -H "X-Guidance-Browser: $(uuidgen | tr '[:upper:]' '[:lower:]')" \
     -d "{\"questionId\":\"$(uuidgen | tr '[:upper:]' '[:lower:]')\",\"type\":\"bedrock_embeddings\",\"model\":\"cohere.embed-multilingual-v3\",\"input\":\"How do I overcome fear?\"}"
   ```

8. **Deploy to GitHub:**
   ```bash
   git add _config.yml
   git commit -m "Enable Cloudflare Worker for spiritual guidance"
   git push
   ```

### Enabling Bedrock In Production Runtime

1. Ensure Bedrock collection embeddings are generated under:
   - `data/embeddings/providers/bedrock-cohere-embed-multilingual-v3/collections/`
2. Set `_data/embeddings.yml`:
   - `active_provider: bedrock-cohere`
   - `active_model: cohere.embed-multilingual-v3`
3. Deploy site + worker.
4. Validate `/guidance`:
   - Provider badge shows `Amazon Bedrock`
   - Query succeeds without keyword-only fallback behavior
   - Worker returns 200 for `type: bedrock_embeddings` requests

### Worker Configuration

The Worker entry point is `workers/entry.js`; proxy routing is in `workers/cloudflare-worker.js` and daily quota storage is in `workers/guidance-quota.js`.

Key features:
- CORS handling for GitHub Pages
- Request validation
- Rate limiting
- Error handling

### Monitoring

View logs and metrics:
```bash
wrangler tail
```

Or visit: https://dash.cloudflare.com/ → Workers & Pages → Your Worker → Metrics

## Cloudflare R2 (Puranic Embeddings)

Large Puranic embedding files exceed Cloudflare Pages' 25 MiB per-file limit and are stored in R2 instead.

**Bucket:** `hanuman-gpt-embeddings`
**Public URL:** `https://pub-7a286ab192d84d218d1bcca8bbd68361.r2.dev`

### Initial Setup (already done)

```bash
npx wrangler r2 bucket create hanuman-gpt-embeddings
npx wrangler r2 bucket dev-url enable hanuman-gpt-embeddings --force
```

### Uploading / Re-uploading Puranic Embeddings

After running `verse-index-sources` locally, upload the generated files to R2:

```bash
npx wrangler r2 object put hanuman-gpt-embeddings/puranic/shiv-puran-part1.json \
  --file data/embeddings/puranic/shiv-puran-part1.json \
  --content-type application/json \
  --remote

npx wrangler r2 object put hanuman-gpt-embeddings/puranic/ananda-ramayan.json \
  --file data/embeddings/puranic/ananda-ramayan.json \
  --content-type application/json \
  --remote
```

### How the Frontend Accesses R2

The URLs are injected at build time in `guidance.html`:

```javascript
window.EMBEDDINGS_CONFIG.puranicSources = {
  "shiv-puran": "https://pub-7a286ab192d84d218d1bcca8bbd68361.r2.dev/puranic/shiv-puran-part1.json",
  "ananda-ramayan": "https://pub-7a286ab192d84d218d1bcca8bbd68361.r2.dev/puranic/ananda-ramayan.json"
}
```

The Worker can also access the bucket directly via the `EMBEDDINGS_BUCKET` R2 binding defined in `wrangler.toml`.

> **Note:** `data/embeddings/puranic/` is excluded from the Jekyll build in `_config.yml` to prevent build failures. Only `data/embeddings/providers/` (small verse-level embeddings) is included.

## Troubleshooting

### GitHub Pages Build Failures

Check build status:
- Go to repository → Actions tab
- Look for Jekyll build errors
- Common issues: Invalid YAML, unsupported plugins

### Worker Not Responding

1. Check worker is deployed: `wrangler deployments list`
2. Verify secret is set: `wrangler secret list`
3. Check logs: `wrangler tail`
4. Validate CORS settings in worker code
5. For Bedrock mode, confirm:
   - `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY` are set
   - `AWS_REGION` matches enabled Bedrock region
   - IAM user/role has `bedrock:InvokeModel` permission for chosen model

### Changes Not Appearing

**GitHub Pages:**
- Wait 1-2 minutes for rebuild
- Check Actions tab for build status
- Clear browser cache (Cmd+Shift+R)

**Cloudflare Worker:**
- Changes are instant after `wrangler deploy`
- Clear Cloudflare cache if needed

## See Also

- [Observability](observability.md) - Dashboard access and planned provider/model queries
- [Setup Guide](setup.md) - Local development
- [Developer Guide](guide.md) - Full developer documentation
- [Spiritual Guidance Feature](../reference/spiritual-guidance.md)
