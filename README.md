# Hanuman GPT: AI Spiritual Guide

🚩 **Jai Hanuman 🏹 Jai Shri Ram**

**🌐 [View the live interactive website →](https://hanumanji.ai/)**

[![Observability](https://img.shields.io/badge/Observability-Dashboard-F38020)](https://dash.cloudflare.com/?to=/:account/workers-and-pages/observability)

Cloudflare login and access to the Hanumanji.ai account are required. [Monitoring access and current coverage](docs/guides/observability.md).

_May Lord Hanuman's blessings be with all who study and recite these sacred verses._

---

## About

A detailed, verse-by-verse exploration of sacred Hindu texts related to Lord Hanuman.

**Currently featured:**
- **Hanuman Chalisa** ✅ Complete - 43 verses by Goswami Tulsidas glorifying Lord Hanuman
- **Sankat Mochan Hanumanashtak** ✅ Complete - 8 published verses for removing obstacles
- **Sundar Kaand** 🚧 In Progress - 45 of 598 canonical entries available; the latest 10 entries are text only
- **Bajrang Baan** ✅ Complete - 59 verses of protective Hanuman stuti by Goswami Tulsidas
- **Hanuman Bahuk** ✅ Complete - 44 verses by Goswami Tulsidas, composed during illness as a prayer to Hanuman for relief

**Coming soon:**
- Hanuman Stuti - Devotional hymns
- Hanuman Kavacham - Protective armor of Hanuman

This guide provides deep understanding of each verse with translations, meanings, stories from the Ramayana, and practical applications for modern life - all available in **English** and **हिन्दी (Hindi)**.

## Features

- **📖 5 Collections** - Hanuman Chalisa (43), Sankat Mochan Hanumanashtak (8), Sundar Kaand (45), Bajrang Baan (59), Hanuman Bahuk (44)
- **🔤 Bilingual** - Full content in English and हिन्दी (Hindi) with word-by-word meanings, transliteration, and interpretive explanations
- **🎵 Audio Pronunciation** - Regular and slow recitations where available (AI-generated via Eleven Labs)
- **🖼️ AI-Generated Images** - Artwork for illustrated verses (gpt-image-1); the latest Sundar Kaand entries are text only
- **💬 Spiritual Guidance** - Ask questions and receive GPT-4 powered guidance based on relevant verses → [Try it](https://hanumanji.ai/guidance) | [Learn more](docs/reference/spiritual-guidance.md)
- **📕 Custom Books** - Generate printable books (Hanuman Chalisa only) → [Book Generator](https://hanumanji.ai/chalisa/book) | [Documentation](docs/reference/book-generation.md)
- **📖 Learn** - Shared foundations on Hanumanji, the Ramayana, Tulsidas and chronology, plus a Hanuman Chalisa reading path (currently English) → [Explore Learn](https://hanumanji.ai/learn/) | [Chalisa path](https://hanumanji.ai/learn/hanuman-chalisa/)
- **🔍 Search** - Find verses across all collections
- **🧠 Hanuman Quiz** - Interactive bilingual quiz with randomized question bank
- **📖 Context** - Stories from Ramayana and Puranic texts for deeper understanding

## For Developers

Want to contribute or run this locally?

### Monitoring (Cloudflare login required)

[Open the Cloudflare observability dashboard](https://dash.cloudflare.com/?to=/:account/workers-and-pages/observability), sign in, and select the account that owns Hanumanji.ai. Access requires membership with the appropriate Cloudflare permissions; the README link does not grant access.

The API Worker is **`hanumanji-api`**. The [observability guide](docs/guides/observability.md) explains how to reach it and distinguishes available Cloudflare views from planned instrumentation. Provider/model performance and browser retrieval health are tracked in [#55](https://github.com/sanatan-learnings/hanuman-gpt/issues/55); they are not presented as existing custom dashboards.

### Quick Start: Run Locally

```bash
# 1. Clone the repository
git clone https://github.com/sanatan-learnings/hanuman-gpt.git
cd hanuman-gpt

# 2. Set up Python virtual environment
python3 -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate

# 3. Install Python dependencies
pip install -r scripts/requirements.txt

# 4. Install Ruby dependencies
bundle install

# 5. Run Jekyll locally
bundle exec jekyll serve --force_polling

# Visit http://localhost:4000/
```

**→ See [Local Development Guide](docs/guides/local-development.md)** for detailed setup instructions and troubleshooting.

To test **Ask Hanuman** with a local API Worker, follow the [local chat setup](docs/guides/chat-provider-switching.md#local-dev-server), including copying `.dev.vars.example` to `.dev.vars` and adding development keys.

### Generate New Verse Content

Use `verse-generate` to create new verses with AI-generated content, images, audio, and embeddings.

**→ See [Content Generation Guide](docs/guides/content-generation.md)** for complete instructions.

### Embedding Provider Switching

Provider switching (OpenAI ↔ Bedrock Cohere ↔ Hugging Face), generation commands, and runtime config are documented in:

- [Embedding Provider Switching Guide](docs/guides/embedding-provider-switching.md)

## Documentation

**Guides:**
- [Local Development](docs/guides/local-development.md) - Setup and run locally
- [Content Generation](docs/guides/content-generation.md) - Generate verses with AI
- [Cloudflare Worker Setup](docs/guides/cloudflare-worker-setup.md) - Deploy API proxy
- [Observability](docs/guides/observability.md) - Authenticated dashboard access and instrumentation status
- [Learn Content](docs/guides/chalisa-learning.md) - Source imports and shared learning navigation

**Reference:**
- [Background](docs/reference/background.md) - About the sacred texts
- [Book Generation](docs/reference/book-generation.md) - Create printable books
- [Spiritual Guidance](docs/reference/spiritual-guidance.md) - RAG system details
- [Tech Stack](docs/reference/tech-stack.md) - Architecture and technologies
- [Multilingual](docs/reference/multilingual.md) - Internationalization

**→ See [docs/README.md](docs/README.md)** for complete documentation index.

## Contributing

We welcome contributions! Whether it's:
- Translation improvements
- Additional languages (Tamil, Telugu, Spanish planned)
- New image themes
- Bug fixes or features

See [CONTRIBUTING.md](CONTRIBUTING.md) to get started.

**Upcoming Features:** Check [GitHub Issues](https://github.com/sanatan-learnings/hanuman-gpt/issues)

## Acknowledgments

### Content Creation
- **gpt-image-1** (OpenAI) - AI-generated verse images
- **Eleven Labs** - AI text-to-speech for audio recitations (eleven_multilingual_v2)
- **ffmpeg** - Audio post-processing for speed control
- **GPT-4** (OpenAI) - Spiritual guidance generation
- **OpenAI + AWS Bedrock Cohere + Hugging Face** - Configurable embeddings providers for semantic search
- **Claude Code** (Anthropic) - AI-assisted content generation and development
- **Human review** - All content validated for accuracy and devotional authenticity

### Content Sources
- **Sundar Kaand**: [Hindi Wikipedia - Sundar Kaand](https://hi.wikipedia.org/wiki/%E0%A4%B8%E0%A5%81%E0%A4%A8%E0%A5%8D%E0%A4%A6%E0%A4%B0%E0%A4%95%E0%A4%BE%E0%A4%A3%E0%A5%8D%E0%A4%A1)
- **Hanuman Chalisa**: AI-generated content (OpenAI)
- **Hanuman Ashtak**: AI-generated content (OpenAI)

### Technology
Built with Jekyll, GitHub Pages, gpt-image-1, ElevenLabs, GPT-4, and sanatan-verse-sdk.

→ See [Tech Stack](docs/reference/tech-stack.md) for complete architecture and technology details

## License

Created for educational, devotional, and non-commercial purposes.
May it serve the spiritual upliftment of all beings.

---

🚩 **Jai Hanuman 🏹 Jai Shri Ram**
