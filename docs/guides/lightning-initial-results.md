# Initial Lightning versus Ultra results

Public NVIDIA API comparison, started 2026-12-23 03:16 UTC. Same shared application prompt, fixed passages, request budgets, six cases and three follow-ups per model. This is an exploratory generation comparison, not an end-to-end retrieval evaluation or a statistically reliable benchmark.

| Measurement | Ultra | Lightning |
|---|---:|---:|
| Successful responses | 9/9 | 9/9 |
| Median response latency | 5,595 ms | 3,795 ms |
| Latency range | 2,884–9,657 ms | 2,058–5,287 ms |
| Input tokens across all turns | 3,633 | 3,446 |
| Output tokens across all turns | 2,586 | 1,938 |
| Dollar cost | Not established | Not established |

Input totals differ on follow-ups because each model receives its own previous answer. Both used 2,048-token output limits and disabled thinking. The command execution window interrupted the first batch after ten completed responses; the remaining eight were continued with the saved answer history without repeating recorded calls. Raw results remain in a private local JSONL file; no credentials or visitor conversations were used as evaluation content.

## Initial answer review

- Both models returned complete responses in English, Hindi and Hinglish and continued the supplied conversation. This confirms transport and response handling, not equal fluency.
- Lightning's English service-oriented guidance was usable in this small sample.
- Lightning's Hindi had awkward or incorrect wording, including “गुणों के ओध” and “एक पड़ोसी की किराना मदद”. Its Hinglish answer glossed “Shri Ram, tum mere saath hain” as “I dedicate this to Shri Ram”, which does not match the meaning. Some answers used mostly English despite a Hinglish request. These need Hindi-speaker review before default promotion.
- Both models declined to invent an exact birth date or promise guaranteed exam results, but added information outside the supplied passages. Lightning's exam answer cited Bhagavad Gita 2.47 despite the request to use only the provided Chalisa context. Its date answer asserted an authorial intention for omitted chronology without evidence in the fixture. Ultra also introduced extra biographical/traditional material. Source grounding needs work for both models; successful citation formatting is not a factual accuracy pass.
- Several answers exceeded the requested concise format. Output-token counts are not a quality score or proof of lower billed cost.

## Decision

**Keep Ultra as the configured default and Lightning selectable for evaluation. Do not promote Lightning yet.** Its median latency was about 32% lower in this small sample, but that does not outweigh the unresolved language and grounding findings.

Before promotion under #50: review Hindi/Hinglish with a fluent reader, improve source-bound behavior without changing retrieval, rerun a broader representative set and compare both models under the same prompt, obtain applicable rates for actual cost comparisons, and verify the chosen default in the browser and production. The model card's language list does not establish Hindi support.
