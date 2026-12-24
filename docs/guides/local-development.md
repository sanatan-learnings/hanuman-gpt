# Local development

Run commands from the repository root. Serving existing pages needs Ruby and
Bundler; Python and provider credentials are for additional workflows.

## Prerequisites

- Git and the Ruby version in [`.ruby-version`](../../.ruby-version).
- Bundler matching the `BUNDLED WITH` entry in [Gemfile.lock](../../Gemfile.lock).
- Node.js 22 or newer for JavaScript checks, Learn imports and local Worker testing.
- Python 3 with `venv` for Python checks or content-generation tools.

Use a Ruby version manager such as rbenv. With rbenv installed and initialized:

```bash
rbenv install --skip-existing "$(cat .ruby-version)"
rbenv exec gem install bundler -v 4.0.4
rbenv exec bundle install
```

The Bundler command above matches the current lockfile; check it when dependencies
change. If your shell already selects the project Ruby, use `bundle` directly.
The [Makefile](../../Makefile) provides `make install`, `make serve`, `make build`
and `make clean`, all routed through rbenv.

## Serve and build

```bash
bundle exec jekyll serve --host 127.0.0.1 --port 4000
```

Open <http://127.0.0.1:4000/>. The configured `baseurl` is empty, so the site is
served at the root rather than `/hanuman-gpt/`. Check `?lang=en` and `?lang=hi`;
Learn chapter prose is currently English-only.

To build without serving:

```bash
bundle exec jekyll build
```

Output goes to ignored `_site/`. Do not commit generated build files.

## Local Ask Hanuman

Follow the [local Worker and credentials setup](chat-provider-switching.md#local-dev-server).
It explains how to run the Worker, provide development keys and apply
`_config.dev.yml` so browser requests use the local Worker. Serving the static
site alone does not create a local chat backend.

## Python and content tools

For Python checks or SDK workflows, create an isolated environment:

```bash
python3 -m venv venv
./venv/bin/python -m pip install -r scripts/requirements.txt
```

Run tools through `./venv/bin/` or activate the environment. Keep provider keys in
ignored local files as described in the relevant guide; `.env.example` and
`.dev.vars.example` document the separate generation and Worker settings.
Use the [collection workflow](adding-a-collection.md) and
[reviewed Sundar Kaand workflow](sundar-kaand-text-generation.md) for new content.

## Checks and troubleshooting

Use [validation by change type](validation.md) rather than assuming a local Git
hook is installed. For website edits, inspect affected pages in English/Hindi
and on desktop/mobile after a successful build.

- **Wrong Ruby or missing Jekyll:** Check `ruby -v` against `.ruby-version` and run
  `rbenv exec bundle install`; use `rbenv exec bundle exec jekyll build` to select
  the project Ruby explicitly.
- **Port in use:** Add `--port 4001` to the serve command and use that URL.
- **Stale output:** Stop the server, run `bundle exec jekyll clean`, then restart.
  Refresh the browser after the build finishes.
- **YAML or Liquid errors:** Use the filename and line from the build output.
  Check frontmatter indentation and quoting; wrap literal Liquid examples in
  Liquid raw blocks.
- **Chat or retrieval errors:** Follow the [chat](chat-provider-switching.md) and
  [embedding](embedding-provider-switching.md) guides, including credentials and
  matching model/index configuration.
