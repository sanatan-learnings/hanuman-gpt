# Learn: foundations and text paths

`/learn/` is the top-level learning hub, reachable from the desktop header,
mobile navigation and home page. It separates shared **Foundations** (chronology,
Ramayana tellings, Hanumanji and Tulsidas) from the **Hanuman Chalisa** reading path.
The shared learning material is surfaced through Learn; collection pages do not repeat a Decoded promotional card. The Chalisa reading path is available at `/learn/hanuman-chalisa/`.

The first four chapters have canonical routes under `/learn/foundations/`.
Published Chalisa-specific chapters and the explicit in-development placeholder
for Living the Chalisa use `/learn/hanuman-chalisa/`. Chapter prose still comes
from the pinned Hanuman Chalisa Decoded source; this organization does not rename
the repository, change its revision or broaden the claims of its original prose.

All eight old `/chalisa/learn/` URLs remain supported. Cloudflare `_redirects`
provides permanent redirects to the new routes; generated fallback pages support
local/static servers and preserve the query string and fragment using JavaScript.
An ordinary fallback link is available without JavaScript. Canonical chapter IDs
and machine-readable export paths remain stable; their canonical page URLs,
sitemap entries and navigation reflect the new organization.

The material is English-only. Selecting Hindi displays “हिन्दी संस्करण जल्द आ
रहा है” and a **Read in English** link. `data-fixed-lang="en"` preserves that link's
destination when general navigation language preferences are applied. Learn
navigation itself has English and Hindi labels.

## Content source and updates

The guide repository remains the authoritative place to edit chapter prose and graphics. `_learning/` and `assets/chalisa-learn/images/` are generated snapshots, committed so ordinary GitHub Pages builds and PR previews serve the same reviewed content without runtime cross-repository requests. Do not edit these generated files directly.

`_data/chalisa-learning.json` records the source repository, exact commit, chapter navigation, `track` and canonical `route`. Route changes are applied through the importer and regenerated snapshots; do not hand-edit imported prose. To update:

1. Make editorial changes in the guide repository and merge its PR.
2. Check out the desired source commit locally and update `revision` in `_data/chalisa-learning.json`. It must be a full commit SHA. Update chapter metadata if the source structure changes.
3. Import from that clean, pinned checkout:

```bash
node scripts/import-chalisa-learning.mjs --source /path/to/hanuman-chalisa-decoded
node scripts/import-chalisa-learning.mjs --source /path/to/hanuman-chalisa-decoded --check
```

4. Review the generated diff, graphics and navigation. Commit imported content together with its pin update. If a chapter or graphic is removed, explicitly review and remove its obsolete generated counterpart.

The importer preserves chapter text and graphic alt text, moves the original title into page metadata, and replaces the source's final GitHub navigation with equivalent site navigation. It rewrites chapter, image and Hanumanji.ai links for site routes, and enables Markdown inside expandable notes for Kramdown. Other references remain linked to their original sources.

Original source text and graphics retain **CC BY-SA 4.0** licensing and creator credits; third-party exclusions remain applicable. Every guide page displays attribution and links to the pinned source. The original license is preserved at `assets/chalisa-learn/SOURCE-LICENSE.txt`. This license does not relicense the rest of the site.

## Local checks

```bash
node --test tests/chalisa-learning.test.mjs
bundle exec jekyll serve --config _config.yml,_config.dev.yml --force_polling
```

Open `/learn/?lang=en` for foundations and paths, or `/learn/hanuman-chalisa/?lang=en` for the Chalisa path. Verify Hindi with `?lang=hi`. The guide needs no model credentials or Worker requests.

After a build, validate internal destinations and anchors:

```bash
node scripts/check-chalisa-learning-links.mjs
```

The dedicated CI workflow checks unit behavior, imports the pinned source in verification mode, builds Jekyll and validates guide links. Existing PR previews use the committed snapshots. Publishing these pages follows the site's normal merge/deployment flow; this integration does not deploy or modify the Worker.

Repository renaming, homepage introduction copy (#73), reading-progress tracking, new chapter prose, Hindi chapter translation and per-verse reflections (#37) remain separate work.
