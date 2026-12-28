# Learn: foundations and text paths

`/learn/` is the top-level learning hub, reachable from the desktop header,
mobile navigation and home page. The **Start here** introduction follows
**Meet Hanuman Ji → Hanuman Ji in the Ramayana → Tulsidas and Hanuman Ji**,
then the **Hanuman Chalisa** path continues with understanding and guided
exploration. **Learning from Hanuman Ji in everyday life** remains in development.
**The world of Hanuman Ji: yugas and chronology** appears under **Appendix**,
outside the published main sequence.

`_data/chalisa-learning.json` owns the website ordering and titles. Its chapter
array follows the recommended path, followed by optional background; the existing
chapter `number` values remain stable internal IDs. Reader-facing `display_number`
values follow the story from 1 to 6; chronology has `null` and appears as an
unnumbered appendix. Source headings, cards, sidebar and exports use that same
visible numbering. `track: foundations` contains legacy IDs 3, 2 and 4;
legacy ID 1 uses `track: background`. Existing routes, including the chronology
route `/learn/foundations/yugas-and-chronology/`, and machine-readable IDs remain
unchanged. The hub retains `#foundations` as an alias while new introductory
links use `#start-here`; optional material uses `#background`.

The sidebar, hub cards, source transitions and Previous/Next links follow the
same main sequence, including the transition from Tulsidas to understanding the
Chalisa. The appendix has a return to the introduction, rather than being
inserted into that sequence. In-development chapters are not the next published
lesson. See the [guide's editorial convention](https://github.com/sanatan-learnings/hanuman-guide/blob/main/docs/editorial-guide.md#reader-entry-and-naming).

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
node scripts/import-chalisa-learning.mjs --source /path/to/hanuman-guide
node scripts/import-chalisa-learning.mjs --source /path/to/hanuman-guide --check
```

4. Review the generated diff, graphics and navigation. Commit imported content together with its pin update. If a chapter or graphic is removed, explicitly review and remove its obsolete generated counterpart.

The importer preserves chapter text and graphic alt text, moves the original title into page metadata, and replaces the source's final GitHub navigation with equivalent site navigation. It rewrites chapter, image and Hanumanji.ai links for site routes, and enables Markdown inside expandable notes for Kramdown. Other references remain linked to their original sources.

Original source text and graphics retain **CC BY-SA 4.0** licensing and creator credits; third-party exclusions remain applicable. Every guide page displays attribution and links to the pinned source. The original license is preserved at `assets/chalisa-learn/SOURCE-LICENSE.txt`. This license does not relicense the rest of the site.

## Comparison cards

The Ramayana chapter keeps grouped, three-column Markdown tables in the source
so GitHub readers can scan the tellings side by side. On the website,
`assets/js/learning-comparisons.js` enhances matching tables within
**How do the two main tellings differ?** into paired copper and teal cards. The work
names remain visible, the text stays selectable, and the panels stack on narrow
screens. Without JavaScript, the original tables remain available.

Keep the column order **What to notice | Valmiki Ramayana | Ramcharitmanas**.
An inline `<br>` separates each explanation from its source references. Change
the prose in the guide repository, then follow the pin/import process above.

## Local checks

```bash
node --test tests/chalisa-learning.test.mjs
bundle exec jekyll serve --config _config.yml,_config.dev.yml --force_polling
```

Open `/learn/?lang=en` for the introduction and paths, or `/learn/hanuman-chalisa/?lang=en` for the Chalisa path. Verify Hindi with `?lang=hi`. The guide needs no model credentials or Worker requests.

After a build, validate internal destinations and anchors:

```bash
node scripts/check-chalisa-learning-links.mjs
```

The dedicated CI workflow checks unit behavior, imports the pinned source in verification mode, builds Jekyll and validates guide links. Existing PR previews use the committed snapshots. Publishing these pages follows the site's normal merge/deployment flow; this integration does not deploy or modify the Worker.

The homepage can resume the last visited published chapter or verse using local browser history; see [homepage discovery](homepage-discovery.md). Chapter completion tracking, new chapter prose, Hindi chapter translation and per-verse reflections (#37) remain separate work.

## Source identity migration

The agreed source repository is [sanatan-learnings/hanuman-guide](https://github.com/sanatan-learnings/hanuman-guide), titled **Hanuman Guide**. Retain the original Hanuman Chalisa Decoded credit alongside the current attribution and keep individual notices and the source license intact.

Source [PR #3](https://github.com/sanatan-learnings/hanuman-guide/pull/3) is merged and the repository has been renamed. The registry pins the merged [guide PR #9](https://github.com/sanatan-learnings/hanuman-guide/pull/9), including Part 3’s focus on Hanuman Ji and its Chitrakoot illustration, the descriptive chapter filenames from [guide PR #8](https://github.com/sanatan-learnings/hanuman-guide/pull/8), and the Ramayana revisions from [guide PR #7](https://github.com/sanatan-learnings/hanuman-guide/pull/7). The exact source revision is recorded in `_data/chalisa-learning.json`. Source merges are not pulled automatically; future updates follow the pinned import procedure above. The old GitHub repository URL returns a permanent redirect to the new location.

For an existing source checkout, update its remote after the rename:

```bash
git remote set-url origin https://github.com/sanatan-learnings/hanuman-guide.git
git remote -v
```

CI reads both repository and revision from the registry. The import script and registry filename retain their existing names. Registry `source` values and generated snapshot filenames follow the guide’s descriptive chapter filenames; public routes, internal chapter IDs, `decoded/` export IDs and `/content/v1/` URLs remain stable. The website's `/learn/` hierarchy and eight legacy redirects stay in place. See [source issue #1](https://github.com/sanatan-learnings/hanuman-guide/issues/1) for the migration and [source issue #2](https://github.com/sanatan-learnings/hanuman-guide/issues/2) for the broader README refactor.
