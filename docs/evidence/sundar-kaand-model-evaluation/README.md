# Sundar Kaand model-evaluation evidence

These snapshots contain SDK-parsed generated page data, not raw API responses.
They contain no API keys or provider reasoning traces. Files are JSON evidence,
not `_verses` entries or publishable verse pages.

- [Lightning generated snapshot](lightning.generated.json): rejected output from
  `nvidia/nemotron-3.5-lightning-30b-a3b`, using released SDK 0.103.0.
- [Super VL generated snapshot](super-vl.generated.json): isolated SDK PR #158
  evaluation of `nvidia/nemotron-3.5-super-vl-120b-a12b`.
- [Super VL assistant-edited snapshot](super-vl.reviewed.json).
- [Readable before/after comparison](super-vl-editorial-changes.md): every changed
  field and the reason for the edit.
- [Complete JSON diff](super-vl-editorial.diff).
- [Completed OpenAI-hosted ten-entry comparison](openai-comparison/README.md):
  unedited GPT-6.2 Sol outputs, structural checks, initial review, usage, and
  recommendation for a further reviewed batch.
- [Remaining nine Super VL pilot entries](super-vl-batch/README.md): generated
  snapshots, request usage, structural checks, and editorial findings. All nine
  need corrections; the expanded sample does not support unattended generation.
- [Evaluation decisions and limitations](../../guides/sundar-kaand-model-evaluation.md).

The original generated snapshots are preserved separately from the corrected
one. No AI-generated snapshot is treated as a translation authority.
