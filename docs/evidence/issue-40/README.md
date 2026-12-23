# Issue 40: Ultra browser validation

User-provided screenshots of Ask Hanuman with NVIDIA API Catalog / Nemotron 3 Ultra selected:

- [English interface](ultra-english.png)
- [Hindi interface](ultra-hindi.png)

Both show rendered source cards and the selected model. These are progress evidence, not a comprehensive answer-quality evaluation or proof of the site-wide default.

A separate production API check returned HTTP 200 with English and Hindi answers while preparing the default-change PR. The earlier upstream 404 was not reproduced in that check. Production default activation, recovery-model verification and follow-up/citation smoke tests remain deployment checks under #40/#45.
