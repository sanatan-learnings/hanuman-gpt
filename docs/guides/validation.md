# Validating changes

Run checks that exercise the changed behavior. Documentation-only edits need
link and diff checks; they do not require model requests or media generation.
Report the checks performed and any environment limitations.

Use a Python virtual environment for Python and SDK commands. Setup is described
in [local development](local-development.md). The CI workflows linked below
record their dependencies and runtime versions.

| Change | Checks |
| --- | --- |
| Source parsing, canonical data or coverage | `./venv/bin/python -m unittest discover -s tests -p 'test_*.py' -v`; see [source CI](../../.github/workflows/source-tests.yml) |
| Chat, retrieval, provider settings or client behavior | `node --test tests/*.test.mjs`; see [chat CI](../../.github/workflows/chat-tests.yml) |
| Homepage feature coverage, local reading history or daily reflection | `node --test tests/homepage-discovery.test.mjs`; `./venv/bin/python -m unittest discover -s tests -p 'homepage_discovery_test.py' -v`; see [homepage discovery](homepage-discovery.md) |
| Website content, templates, styles or navigation | `bundle exec jekyll build`, then inspect affected routes locally in English/Hindi and at relevant desktop/mobile widths |
| Decoded guide import or links | `node scripts/check-chalisa-learning-links.mjs` after building; see [import verification](chalisa-learning.md) |
| Machine-readable exports | Follow [agentic content validation](agentic-content.md) and [export CI](../../.github/workflows/agentic-content.yml); validation requires a built site |
| Documentation | Check added/changed relative links and commands against tracked files; run `git diff --check` |

The [Makefile](../../Makefile) provides `make build` and `make serve` through
rbenv. Use the project's [.ruby-version](../../.ruby-version) and
[Gemfile.lock](../../Gemfile.lock) rather than assuming the system Ruby or a
version copied into a guide. For local chat testing, follow the
[Worker setup](chat-provider-switching.md#local-dev-server) so the browser uses
the development Worker.

## Publishing verse changes

- Verify Devanagari against the selected source and canonical YAML. Preserve IDs,
  printed references and sequence positions according to the
  [canonical data conventions](../../data/verses/README.md).
- Check `collection_key`, `verse_type`, `verse_number`, permalink, neighboring
  navigation and the collection index. Check scene and theme references when
  generation includes images.
- Check which media files actually exist before exposing controls or images.
  The verse layout constructs audio paths from the collection and hyphenated
  filename; use `audio_available: false` for intentionally text-only pages.
- Review generated meaning, narrative, language and transliteration separately
  from structural checks. Follow the workflow-specific
  [model decisions](../reference/model-decisions.md).
- If an index changes, verify coverage, dimensions, model metadata and manifest
  checksums using the [embedding guide](embedding-provider-switching.md).

Jekyll publishes `_verses/` as `site.verses`; collection indexes filter by
`collection_key` and sort by global `verse_number`. If a verse is absent or out of
order, check those frontmatter fields before changing the layout. See the
[collection workflow](adding-a-collection.md) for publication steps.

SDK command success and an HTTP 200 do not establish complete files, correct
translations, complete retrieval coverage or grounding quality. Live provider
checks consume account quota; record them separately from offline tests.
