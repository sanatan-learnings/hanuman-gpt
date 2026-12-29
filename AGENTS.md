# Agent Guidelines

Instructions for agents working on Hanuman GPT, a Jekyll site for sacred texts,
multimedia verse pages, the Decoded guide and retrieval-based chat.

## Repository Rules

- Work on a branch; changes go through a pull request, never directly to `main`.
- Do not push unless the user asks.
- Preserve the commit trailer: `Co-Authored-By: Claude Sonnet 4.5 <noreply@anthropic.com>`.
- Run Python and SDK commands inside a virtual environment, using `./venv/bin/…`
  or an activated venv. See [local setup](docs/guides/local-development.md).
- Keep API keys in ignored local environment files or Worker secrets; never commit them.
- Run checks appropriate to the change and report what was verified and any limits.

## Reader-facing names and learning paths

- Refer to the deity as **Hanuman Ji** (हनुमान जी) in authored prose, headings and UI labels. Preserve scripture, exact quotations, published work titles, attribution, domains, URLs, filenames and code identifiers.
- The first-time Learn path is Hanuman Ji → Ramayana tellings → Tulsidas → understanding the Chalisa → guided exploration → learning from Hanuman Ji in everyday life when published. Use **Start here** for the introductory group and **Appendix** for chronology. Keep the menu, hub, chapter transitions and Previous/Next links aligned; do not put optional or in-development chapters in the required published sequence.
- Number the main path 1–6 using registry `display_number`; the appendix is unnumbered. Keep legacy `number`, filenames, routes and export IDs stable. Make each chapter title and opening connect directly to Hanuman Ji. Use **Hanuman Ji** in the banner and preserve **Hanumanji.ai** as the domain/footer identity.
- Edit guide prose and source navigation in `sanatan-learnings/hanuman-guide` first, following its [editorial guide](https://github.com/sanatan-learnings/hanuman-guide/blob/main/docs/editorial-guide.md#reader-entry-and-naming). Update the pinned revision and import snapshots together with website registry/navigation changes; merging the guide alone does not update the site. Preserve existing routes and export IDs. See [Learn import instructions](docs/guides/chalisa-learning.md).

## Source Fidelity and Naming

- Follow `data/sources/` → `data/verses/` → published pages, media and indexes.
  Preserve the selected source wording; document anomalies and editorial decisions
  rather than silently correcting scripture or reconstructing missing passages.
- Mark source metadata explicitly and use the shared reader before parsing verse
  structure. Follow [source conventions](data/sources/README.md); existing source
  formats may retain collection-specific header rules.
- Use verse IDs from YAML `_meta.sequence` directly. Use hyphens in verse IDs,
  associated filenames, media paths and permalinks: `chaupai-01`, not `chaupai_01`.
- Keep canonical IDs, printed source references and global `verse_number` distinct.
  See [canonical data conventions](data/verses/README.md).
- Keep verse numbers out of new titles; the UI displays numbering separately.
- When adopting, changing or retiring a source, update the [Sources and References registry](_data/references.yml) in the same change. Follow the [reference workflow](data/sources/README.md#maintaining-sources-and-references); keep research candidates distinct from sources in use.
- Review generated explanations against the source. Structural validation alone
  does not establish translation or narrative accuracy.

Record every model choice, rejection, recommendation and status change in
[model decisions](docs/reference/model-decisions.md). Read it before changing a
model; keep procedures and test evidence in linked guides, not separate decisions.

## Read for Your Task

| Task | Maintained reference |
| --- | --- |
| Setup, local site and Worker | [Local development](docs/guides/local-development.md), [chat setup](docs/guides/chat-provider-switching.md) |
| Add or publish verses | [Collection workflow](docs/guides/adding-a-collection.md), [content generation](docs/guides/content-generation.md) |
| Source parsing and numbering | [Source conventions](data/sources/README.md), [canonical data](data/verses/README.md) |
| Embedding models and indexes | [Embedding configuration](docs/guides/embedding-provider-switching.md) |
| Decoded guide imports | [Chalisa learning](docs/guides/chalisa-learning.md) |
| Machine-readable exports | [Agentic content](docs/guides/agentic-content.md) |
| Homepage availability, reading history and daily reflection | [Homepage discovery](docs/guides/homepage-discovery.md) |
| Tests and build checks | [Validation](docs/guides/validation.md) |

Use configuration and the installed SDK's `--help` for current versions and
supported options. Do not treat old examples, cost estimates or successful API
calls as evidence of model quality or publication readiness.
