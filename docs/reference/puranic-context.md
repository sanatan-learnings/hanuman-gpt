---
layout: default
title: "Puranic Context"
---

# Puranic Context

Verse pages can display grounded story references from indexed sacred texts via a two-stage SDK workflow.

Read [model decisions](model-decisions.md) before running generation. The legacy
SDK commands below hardcode GPT-4o/GPT-4 and are not the approved generation path
for new work. The reviewed Hanuman–Bhima source uses the explicit workflow below.

## Stage 1 — Index a Source Text

```bash
set -a && source .env && set +a
./venv/bin/verse-index-sources \
  --file data/sources/ananda-ramayan.txt \
  --project-dir .
```

Outputs:
- `data/puranic-index/{key}.yml` — episode index with `_meta` (legend, provider, chunk size)
- `data/embeddings/puranic/{key}.json` — OpenAI embedding vectors

Run once per source. Use `--update-meta` to refresh `_meta` without re-indexing.

## Stage 2 — Generate Context per Verse

```bash
set -a && source .env && set +a
./venv/bin/verse-puranic-context \
  --collection hanuman-chalisa \
  --all
```

For each verse: embeds the verse → cosine similarity search across all indexed sources → generates structured context citing the source section → writes `puranic_context:` into the verse `.md` file. The legacy SDK implementation requires model configuration work before it can be reused under current decisions.

Subject is resolved automatically: collection-level `subject` in `_data/collections.yml` → project-level `defaults.subject` in `_data/verse-config.yml`.

```bash
# Skip verses that already have context (default)
verse-puranic-context --collection hanuman-chalisa --all

# Regenerate all
verse-puranic-context --collection hanuman-chalisa --all --regenerate

# Single verse
verse-puranic-context --collection hanuman-chalisa --verse chaupai-06
```

## Indexed Sources

| Key | File | Episodes |
|---|---|---|
| shiv-puran-part1 | data/sources/shiv-puran-part1.txt | 1009 |
| ananda-ramayan | data/sources/ananda-ramayan.txt | 504 |
| mahabharata-vana-parva-hanuman | data/sources/mahabharata-vana-parva-hanuman.txt | 9 reviewed |

Priority sources to add: Brahmanda Purana (Adhyatma Ramayana), Parasara Samhita — see [GitHub issues](https://github.com/sanatan-learnings/hanuman-gpt/issues).

## Hanuman–Bhima reviewed source

Issue #19 saves Ganguli's complete Vana Parva sections 145–150, including the
opening forest encounter and the closing promise of support. Nine bilingual
episode summaries were drafted in-session and checked against that English
transcription; this was not Sanskrit collation or external scholarly review.
Section URLs, source line ranges, brief evidence excerpts and SHA-256 fingerprints
are recorded in `data/puranic-index/mahabharata-vana-parva-hanuman.yml`.

Four append-only connections appear on Chalisa chaupais **3, 6, 9 and 32**:
humility, Kesari/Vayu parentage, the vast form shown to Bhima, and lasting devotion
to Rama's story. The entries distinguish a parallel narrative from the events
named in the Chalisa. Section 146 does not establish Shiva-avatar theology;
section 149's display to Bhima is not the Lanka scene. The retained historical
social prescriptions in sections 148–149 are not presented as current advice.

Validate the source, reviewed episode citations and matching vectors offline:

```bash
./venv/bin/python scripts/index-hanuman-bhima.py
```

After editing and reviewing the episode summaries, rebuild their vectors with
`OPENAI_API_KEY` in the local environment:

```bash
./venv/bin/python scripts/index-hanuman-bhima.py --embed
```

The default command calls only OpenAI `text-embedding-3-small`. For the selected
Hugging Face alternative, use a venv containing Sentence Transformers and the
cached approved model:

```bash
./venv/bin/python scripts/index-hanuman-bhima.py --embed-huggingface --hf-cache /path/to/cache
```

No text generation, model download or cross-provider fallback is used. Both
JSON files hold required vectors, not duplicate evidence reports. Source changes fail validation until
the section fingerprints and episode evidence are deliberately re-reviewed.

`data/puranic-references.yml` retains offline SDK retrieval and explicitly opts
this reviewed source into live search with `live: true` and model-specific vector
paths. Legacy OCR indexes remain outside live retrieval. The background generator
checks source/section hashes and vector freshness before producing nine local
reading pages, bilingual source records and search/index feeds. Search labels
these as background passages; Guidance verifies their registered IDs and reads
records from this build before reranking and answering. Citations link to local
pages and distinguish reviewed summaries from Ganguli's English excerpts.

Existing Chalisa context is preserved; no blanket `--regenerate` was run. The
background pages are separate from verse collections. Chat defaults and existing
collection embeddings are unchanged. Both selectable embedding models use
matching background vectors, never vectors from another provider.

Verification (2026-12-29): 74 source tests, seven bibliography tests and the Jekyll
build passed. English/Hindi story cards and citation links were checked at 1440,
390 and 320 px. Three English queries (tail, Vayu kinship, Arjuna's banner) and
one Hindi humility query ranked the expected episode first within these nine
episodes, after making humility explicit in the tail summary. This is a small
source-local retrieval check, not an evaluation across the full corpus. The
live-integration update passed 137 Node tests, 74 source tests and 25 Jekyll
fixture tests. Browser checks exercised search → local reading, attributed
English/Hindi summaries, source verification, citations and follow-ups for both
embedding configurations at 1440/390 px. Provider responses in those browser
checks were mocked; live generated-answer quality has not been reevaluated.

## Quality Rules

Only entries with a **genuine section citation** from the indexed source are kept. Entries with placeholder sections (`Not directly mentioned`, `N/A`, `Not applicable`) indicate hallucination and must be removed.

The `puranic_context:` YAML structure in verse files:

```yaml
puranic_context:
- id: hanuman-shiva-avatar
  type: concept          # story | concept | character | etymology | cross_reference
  priority: high         # high | medium | low (display order only, no visual difference)
  title:
    en: Hanuman as an Avatar of Shiva
    hi: हनुमान शिव के अवतार के रूप में
  icon: 🔱
  story_summary:
    en: ...
    hi: ...
  theological_significance:
    en: ...
    hi: ...
  practical_application:
    en: ...
    hi: ...
  source_texts:
  - text: Shiv Puran Part1
    section: Rudrasamhita, Kumarakhanda   # must be a real section
  related_verses: []
```
