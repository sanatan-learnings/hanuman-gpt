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

Edit chapter prose and graphics in the guide repository. Merging to the guide's
`main` selects the exact merge commit on its `website-source` ref and starts the
website's **Publish GitHub Pages** workflow. That build imports the selected
commit and verifies the result before deploying. GitHub Pages keeps serving the
previous build if validation fails. Website merges also build the guide revision
selected on this ref. The workflow run summary and published Learn exports
record the guide commit.

For one-time setup, merge the website workflow first. In the guide repository,
save `WEBSITE_PUBLISH_TOKEN` as an Actions secret. Use a fine-grained token
restricted to `sanatan-learnings/hanuman-gpt` with repository **Actions: Read and
write**, then merge the guide workflow. [GitHub workflow dispatch permissions](https://docs.github.com/en/rest/actions/workflows#create-a-workflow-dispatch-event)

To retry or roll back, run **Publish guide to Hanumanji.ai** from the guide
repository's `main` branch. Leave the input blank to publish main or enter the
full SHA of a previous commit on main. The usual checks still run. A subsequent
merge to guide main resumes automatic publication.

The checked-in `_learning/` and `assets/chalisa-learn/images/` snapshots support
local builds and PR previews. `_data/chalisa-learning.json` records their pinned
revision and owns the chapter routes, IDs and navigation. When a guide change
renames a published file or changes navigation, coordinate a website registry
change. A missing configured chapter or image fails the import. The production
build removes obsolete generated files from its checkout.

To refresh snapshots for a registry change, set `revision` to the full SHA of a
clean guide checkout and run:

```bash
node scripts/import-chalisa-learning.mjs --source /path/to/hanuman-guide
node scripts/import-chalisa-learning.mjs --source /path/to/hanuman-guide --check
```

Review the regenerated content and remove obsolete snapshots from that change.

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
the prose in the guide repository.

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

Source [PR #3](https://github.com/sanatan-learnings/hanuman-guide/pull/3) renamed the
guide repository. The committed snapshot pin is the production fallback until
the guide's `website-source` ref is set. The old GitHub repository URL redirects
to the new location.

For an existing source checkout, update its remote after the rename:

```bash
git remote set-url origin https://github.com/sanatan-learnings/hanuman-guide.git
git remote -v
```

CI reads both repository and revision from the registry. The import script and registry filename retain their existing names. Registry `source` values and generated snapshot filenames follow the guide’s descriptive chapter filenames; public routes, internal chapter IDs, `decoded/` export IDs and `/content/v1/` URLs remain stable. The website's `/learn/` hierarchy and eight legacy redirects stay in place. See [source issue #1](https://github.com/sanatan-learnings/hanuman-guide/issues/1) for the migration and [source issue #2](https://github.com/sanatan-learnings/hanuman-guide/issues/2) for the broader README refactor.
