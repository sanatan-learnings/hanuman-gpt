# Publish the complete site to GitHub Pages

The production site at Hanumanji.ai needs the bundled build in
`.github/workflows/pages.yml`. It runs `bundle exec jekyll build` with this
repository's Gemfile, then verifies exports and learning links before uploading
the generated `_site` artifact to GitHub Pages.

The default **Deploy from a branch** builder can fall back to GitHub's own
Gemfile when it cannot satisfy the repository dependencies. That fallback omits
the custom generator in `_plugins/agentic_content.rb`. Ordinary chapter pages
can still appear while `/content/v1/`, `/llms.txt`, the generated sitemap and
legacy learning redirect pages are missing. A successful hosted build alone
does not establish that these generated files were published.

## Activate the workflow

1. Merge the publishing workflow PR after its build check passes. Pull request
   runs build and validate the production artifact; they do not upload or deploy it.
2. In the **hanuman-gpt** repository, open **Settings → Pages → Build and deployment**
   and set **Source** to **GitHub Actions**. Keep the existing `hanumanji.ai` custom
   domain and HTTPS configuration.
3. Open **Actions → Publish GitHub Pages → Run workflow**, select `main` and run it.
   If the run triggered by the merge already succeeded after the source setting
   was changed, another deployment is unnecessary.
4. Confirm both the build and deploy jobs succeed. Subsequent pushes to `main`
   use this workflow automatically. The `github-pages` environment retains its
   configured protection rules.

The explicit deployment job receives `pages: write` and `id-token: write`;
builds only receive repository read access. Deployment is restricted to `main`
and excluded from pull request events. No new deployment secret is required.

GitHub documents this source setting and artifact deployment flow in
[Using custom workflows with GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages).

## Verify production

After deployment, check these public endpoints:

- `/learn/foundations/goswami-tulsidas/?lang=en`: the expanded Tulsidas chapter,
  attribution and source links at the revision in `_data/chalisa-learning.json`.
- `/content/v1/en/decoded/goswami-tulsidas.json`: the same source repository,
  revision, attribution, license and expanded chapter in the stable export.
- `/content/v1/index.json`, `/llms.txt`, `/sitemap.xml` and `/robots.txt`: generated
  discovery files served successfully.
- `/chalisa/learn/?lang=hi#my-section` and the seven old chapter routes:
  fallback pages that forward to the appropriate `/learn/` destination while
  preserving the query and fragment.

GitHub Pages serves the legacy fallback HTML pages, which redirect in the
browser and provide an ordinary link when JavaScript is unavailable. The
generated `_redirects` file supplies HTTP 301 rules on Cloudflare Pages; GitHub
Pages does not interpret that file. Cloudflare PR previews continue to use
their existing workflow and preview configuration.
