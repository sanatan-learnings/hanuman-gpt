# Understand the Chalisa

Issue #59 integrates [Hanuman Chalisa Decoded](https://github.com/sanatan-learnings/hanuman-chalisa-decoded) as a guided reading experience within Chalisa. The collection page links to `/chalisa/learn/`; no top-level Learn section is added.

The guide landing page retains the title **Hanuman Chalisa Decoded**. Parts 1–6 are published with the source graphics, questions, references, a chapter menu and Previous/Next navigation. Part 7 has an explicit in-development placeholder instead of publishing the unfinished outline.

The guide is English-only. Selecting Hindi displays “हिन्दी संस्करण जल्द आ रहा है” and a **Read in English** link. `data-fixed-lang="en"` preserves that link's destination when general navigation language preferences are applied.

## Content source and updates

The guide repository remains the authoritative place to edit chapter prose and graphics. `_learning/` and `assets/chalisa-learn/images/` are generated snapshots, committed so ordinary GitHub Pages builds and PR previews serve the same reviewed content without runtime cross-repository requests. Do not edit these generated files directly.

`_data/chalisa-learning.json` records the source repository, exact commit and chapter navigation. To update:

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

Restart Jekyll after first adding the `learning` collection. Open `/chalisa/` and follow **Understand the Chalisa**, or open `/chalisa/learn/?lang=en` directly. Verify Hindi with `?lang=hi`. The guide needs no model credentials or Worker requests.

After a build, validate internal destinations and anchors:

```bash
node scripts/check-chalisa-learning-links.mjs
```

The dedicated CI workflow checks unit behavior, imports the pinned source in verification mode, builds Jekyll and validates guide links. Existing PR previews use the committed snapshots. Publishing these pages follows the site's normal merge/deployment flow; this integration does not deploy or modify the Worker.

Reading-progress tracking, automatic content-update PRs, per-verse reflection changes (#37) and chapter-aware AI retrieval are outside this initial integration.
