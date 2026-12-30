# Documentation

Guides and references for Hanumanji.ai. Start with the [project README](../README.md)
for the reader experience and [contributing guide](../CONTRIBUTING.md) for the PR workflow.

## Develop and operate

| Task | Documentation |
| --- | --- |
| Run the site and troubleshoot setup | [Local development](guides/local-development.md) |
| Test local chat or configure providers | [Chat setup](guides/chat-provider-switching.md) |
| Build and validate changes | [Validation](guides/validation.md) |
| Deploy the API Worker and manage hosting | [Deployment](guides/cloudflare-worker-setup.md) |
| Access authenticated Cloudflare views | [Observability](guides/observability.md) |
| Configure Guidance passage selection and compare retrieval | [Guidance retrieval](guides/guidance-retrieval.md) |
| Configure embedding providers and matching indexes | [Embeddings](guides/embedding-provider-switching.md) |
| Understand the site architecture | [Tech stack](reference/tech-stack.md) |

## Maintain content

| Task | Documentation |
| --- | --- |
| Check publication and media coverage | [Coverage audit](reference/content-coverage.md) |
| Add a scripture collection | [Collection workflow](guides/adding-a-collection.md) |
| Maintain the Sources and References page | [Reference workflow](../data/sources/README.md#maintaining-sources-and-references), [shared inventory](../_data/references.yml) |
| Preserve source wording and canonical IDs | [Source conventions](../data/sources/README.md), [canonical data](../data/verses/README.md) |
| Review the seventeen-verse Hanuman Kavacham text collection | [Kavacham publication notes](guides/hanuman-kavacham-text.md) |
| Review the four-verse Hanuman Stuti text collection | [Stuti publication notes](guides/hanuman-stuti-text.md) |
| Review the six-verse Hanumat Pancharatnam text collection | [Pancharatnam publication notes](guides/hanumat-pancharatnam-text.md) |
| Review the 21-verse Panchmukhi Hanuman Kavacham collection | [Source, review and retrieval evidence](evidence/panchmukhi-hanuman-kavacham.md) |
| Review the seventeen-verse Marathi Maruti Stotram collection | [Maruti Stotram publication notes](guides/maruti-stotram-text.md) |
| Review the Hindi Hanuman Aarti collection | [Aarti source and review notes](guides/hanuman-aarti-text.md) |
| Review the Sanskrit Hanumat Vandana collection | [Vandana source and verse parallels](guides/hanumat-vandana-text.md) |
| Generate and review Sundar Kaand text | [Text-only workflow](guides/sundar-kaand-text-generation.md), [ISO 15919 transliteration](guides/sundar-kaand-transliteration.md) |
| Generate images and audio | [Content generation](guides/content-generation.md) |
| Update shared Learn content and the Chalisa reading path | [Pinned source imports](guides/chalisa-learning.md) |
| Retrieve content as JSON or Markdown | [Agentic content access](guides/agentic-content.md) |
| Work on language support | [Multilingual reference](reference/multilingual.md) |

## Understand features and decisions

- [Model decisions](reference/model-decisions.md) — the single record of choices, recommendations, rejected candidates and evaluation limits.
- [Sundar Kaand model evaluation](guides/sundar-kaand-model-evaluation.md) — trials and preserved evidence.
- [Spiritual guidance](reference/spiritual-guidance.md) — retrieval and answer generation.
- [Book generation](reference/book-generation.md) — printable Hanuman Chalisa books.
- [Background](reference/background.md) and [Puranic context](reference/puranic-context.md) — content references.

Use the linked task guide for commands rather than copying procedures into this
index. Runtime configuration and model decisions are linked from the relevant guides.
