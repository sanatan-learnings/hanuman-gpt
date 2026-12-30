# Hanumanji.ai

🚩 **Jai Hanuman · Jai Shri Ram**

Discover Hanuman Ji’s wisdom, courage and devotion to Shri Ram. Learn about his
life, explore sacred scriptures through their verses, meanings and stories,
and find guidance for everyday life.

**[Visit Hanumanji.ai](https://hanumanji.ai/)** ·
[Learn about Hanuman Ji](https://hanumanji.ai/learn/) ·
[Search verses](https://hanumanji.ai/search/) ·
[Ask Hanuman Ji](https://hanumanji.ai/guidance/)

[![Observability](https://img.shields.io/badge/Observability-Dashboard-F38020)](https://dash.cloudflare.com/?to=/:account/workers-and-pages/observability)

The Cloudflare dashboard requires login and access to the Hanumanji.ai account.
See [monitoring access and current instrumentation](docs/guides/observability.md).

## Explore

- **Learn:** Shared foundations on Hanuman Ji, the Ramayana and Tulsidas, plus a
  [Hanuman Chalisa reading path](https://hanumanji.ai/learn/hanuman-chalisa/).
  This material, imported from [*Hanuman Guide*](https://github.com/sanatan-learnings/hanuman-guide), is currently English-only.
- **Read and understand:** Original Devanagari, transliteration, English/Hindi
  translations, explanations and stories on published verse pages. Depth and
  available sections vary by entry; artwork and recitations are available on some pages.
- **Find guidance:** Ask Hanuman Ji uses retrieved passages to inform AI-generated
  answers. Answers can be mistaken; follow the cited verses and their context.

## Scripture coverage

| Collection | Published verse pages |
| --- | ---: |
| [Hanuman Chalisa](https://hanumanji.ai/chalisa/) | 43 |
| [Sundar Kaand](https://hanumanji.ai/sundar-kaand/) | 45 of 598 canonical entries |
| [Bajrang Baan](https://hanumanji.ai/bajrang-baan/) | 59 |
| [Hanuman Bahuk](https://hanumanji.ai/hanuman-bahuk/) | 44 |
| [Sankat Mochan Hanumanashtak](https://hanumanji.ai/sankat-mochan-hanumanashtak/) | 8 |
| [Hanuman Kavacham](https://hanumanji.ai/hanuman-kavacham/) | 17; text only |
| [Hanuman Stuti](https://hanumanji.ai/hanuman-stuti/) | 4; text only |
| [Hanumat Pancharatnam](https://hanumanji.ai/hanumat-pancharatnam/) | 6; text only |
| [Panchmukhi Hanuman Kavacham](https://hanumanji.ai/panchmukhi-hanuman-kavacham/) | 21; text only |
| [Maruti Stotram (Bhimarupi)](https://hanumanji.ai/maruti-stotram/) | 17; Marathi, text only |
| [Hanuman Aarti](https://hanumanji.ai/hanuman-aarti/) | 12 couplets including opening refrain; text only |
| [Hanumat Vandana](https://hanumanji.ai/hanumat-vandana/) | 7 Sanskrit verses; text only |

These counts describe published pages, not uniform translation, source-review or
media completeness. Sundar Kaand is partial; its latest ten entries are text only.
Hanuman Bahuk audio is also partial. Hanuman Stuti, Hanuman Kavacham, Hanumat Pancharatnam and Panchmukhi Hanuman Kavacham are text-only collections;
images and audio will come later. See the [coverage audit](docs/reference/content-coverage.md) for scope,
media counts and how to verify them.

## Run locally

With the Ruby version in [.ruby-version](.ruby-version) and Bundler installed:

```bash
git clone https://github.com/sanatan-learnings/hanuman-gpt.git
cd hanuman-gpt
bundle install
bundle exec jekyll serve --host 127.0.0.1 --port 4000
```

Open <http://127.0.0.1:4000/>. See [local development](docs/guides/local-development.md)
for prerequisites and troubleshooting. Local Ask Hanuman Ji testing also needs the
[development Worker and credentials](docs/guides/chat-provider-switching.md#local-dev-server).

## Develop and contribute

Start with [CONTRIBUTING.md](CONTRIBUTING.md) and the
[documentation index](docs/README.md). Task guides cover
[adding collections](docs/guides/adding-a-collection.md),
[reviewed Sundar Kaand text generation](docs/guides/sundar-kaand-text-generation.md),
[Learn imports](docs/guides/chalisa-learning.md),
[validation](docs/guides/validation.md) and
[machine-readable content](docs/guides/agentic-content.md).

For AI providers and models, use the [decision record](docs/reference/model-decisions.md)
and current [chat](docs/guides/chat-provider-switching.md) and
[embedding configuration](docs/guides/embedding-provider-switching.md).

## Sources and license

Reader-facing attributions are on [Sources and References](https://hanumanji.ai/sources/).
Contributor conventions live in [data/sources](data/sources/README.md)
and [canonical verse data](data/verses/README.md). Content generation uses
[sanatan-verse-sdk](https://github.com/sanatan-learnings/sanatan-verse-sdk).

The repository carries an [Apache 2.0 license](LICENSE). Imported *Hanuman Chalisa
Decoded* text and graphics retain their [CC BY-SA 4.0 license and credits](assets/chalisa-learn/SOURCE-LICENSE.txt),
including third-party exclusions; underlying sources retain their own terms.
